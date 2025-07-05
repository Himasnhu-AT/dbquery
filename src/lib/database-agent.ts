// lib/database-agent.ts
import { PrismaClient } from "@prisma/client";
import { Ollama } from "ollama";

export interface DatabaseSchema {
  tables: {
    name: string;
    columns: {
      name: string;
      type: string;
      nullable: boolean;
      defaultValue?: any;
      isPrimaryKey: boolean;
      isForeignKey: boolean;
      referencedTable?: string;
      referencedColumn?: string;
    }[];
    indexes: {
      name: string;
      columns: string[];
      unique: boolean;
    }[];
  }[];
  relationships: {
    table: string;
    column: string;
    referencedTable: string;
    referencedColumn: string;
    type: "ONE_TO_ONE" | "ONE_TO_MANY" | "MANY_TO_ONE" | "MANY_TO_MANY";
  }[];
}

export class DatabaseAgent {
  private prisma: PrismaClient;
  private ollama: Ollama;
  private schema: DatabaseSchema | null = null;
  public databaseUrl: string;
  public ollamaHost: string;

  constructor(
    databaseUrl: string,
    ollamaHost: string = "http://localhost:11434",
  ) {
    this.databaseUrl = databaseUrl;
    this.ollamaHost = ollamaHost;
    // Initialize Prisma with the provided database URL
    this.prisma = new PrismaClient({
      datasources: {
        db: {
          url: databaseUrl,
        },
      },
    });

    this.ollama = new Ollama({ host: ollamaHost });
  }

  // Fetch and cache the database schema
  async fetchDatabaseSchema(): Promise<DatabaseSchema> {
    if (this.schema) {
      return this.schema;
    }

    try {
      // Try the detailed approach first
      const processedSchema = await this.fetchDetailedSchema();
      this.schema = processedSchema;
      return processedSchema;
    } catch (error) {
      console.warn(
        "Detailed schema fetch failed, trying fallback approach:",
        error,
      );

      // Fallback to simpler approach
      try {
        const processedSchema = await this.fetchSimpleSchema();
        this.schema = processedSchema;
        return processedSchema;
      } catch (fallbackError) {
        console.error("All schema fetching methods failed:", fallbackError);
        throw new Error("Failed to fetch database schema");
      }
    }
  }

  private async fetchDetailedSchema(): Promise<DatabaseSchema> {
    // Get all tables and columns with proper aliases
    const tables = await this.prisma.$queryRaw<any[]>`
      SELECT
        c.table_name,
        c.column_name,
        c.data_type,
        c.is_nullable,
        c.column_default,
        c.ordinal_position,
        CASE WHEN pk.column_name IS NOT NULL THEN true ELSE false END as is_primary_key
      FROM information_schema.columns c
      LEFT JOIN (
        SELECT kcu.table_name, kcu.column_name
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
          ON tc.constraint_name = kcu.constraint_name
        WHERE tc.constraint_type = 'PRIMARY KEY'
      ) pk ON c.table_name = pk.table_name AND c.column_name = pk.column_name
      WHERE c.table_schema = 'public'
      ORDER BY c.table_name, c.ordinal_position;
    `;

    // Get foreign key relationships
    const foreignKeys = await this.prisma.$queryRaw<any[]>`
      SELECT
        kcu.table_name,
        kcu.column_name,
        ccu.table_name AS foreign_table_name,
        ccu.column_name AS foreign_column_name,
        tc.constraint_name
      FROM information_schema.table_constraints AS tc
      JOIN information_schema.key_column_usage AS kcu
        ON tc.constraint_name = kcu.constraint_name
      JOIN information_schema.constraint_column_usage AS ccu
        ON ccu.constraint_name = tc.constraint_name
      WHERE tc.constraint_type = 'FOREIGN KEY'
      AND tc.table_schema = 'public';
    `;

    // Get indexes with error handling for different database types
    let indexes: any[] = [];
    try {
      indexes = await this.prisma.$queryRaw<any[]>`
        SELECT
          schemaname,
          tablename,
          indexname,
          indexdef
        FROM pg_indexes
        WHERE schemaname = 'public';
      `;
    } catch (indexError) {
      console.warn(
        "Could not fetch indexes (might not be PostgreSQL):",
        indexError,
      );
      // For non-PostgreSQL databases, we'll skip indexes for now
      indexes = [];
    }

    return this.processSchemaData(tables, foreignKeys, indexes);
  }

  private async fetchSimpleSchema(): Promise<DatabaseSchema> {
    // Simplified approach - just get basic table and column info
    const tables = await this.prisma.$queryRaw<any[]>`
      SELECT
        table_name,
        column_name,
        data_type,
        is_nullable,
        column_default
      FROM information_schema.columns
      WHERE table_schema = 'public'
      ORDER BY table_name, ordinal_position;
    `;

    const tableMap = new Map<string, any>();

    // Group columns by table
    tables.forEach((row) => {
      const tableName = row.table_name;
      if (!tableMap.has(tableName)) {
        tableMap.set(tableName, {
          name: tableName,
          columns: [],
          indexes: [],
        });
      }

      const table = tableMap.get(tableName);
      table.columns.push({
        name: row.column_name,
        type: row.data_type,
        nullable: row.is_nullable === "YES",
        defaultValue: row.column_default,
        isPrimaryKey: false, // We can't determine this easily in fallback
        isForeignKey: false,
        referencedTable: undefined,
        referencedColumn: undefined,
      });
    });

    return {
      tables: Array.from(tableMap.values()),
      relationships: [],
    };
  }

  private processSchemaData(
    tables: any[],
    foreignKeys: any[],
    indexes: any[],
  ): DatabaseSchema {
    const tableMap = new Map<string, any>();

    // Group columns by table
    tables.forEach((row) => {
      const tableName = row.table_name;
      if (!tableMap.has(tableName)) {
        tableMap.set(tableName, {
          name: tableName,
          columns: [],
          indexes: [],
        });
      }

      const table = tableMap.get(tableName);
      const fk = foreignKeys.find(
        (fk) =>
          fk.table_name === tableName && fk.column_name === row.column_name,
      );

      table.columns.push({
        name: row.column_name,
        type: row.data_type,
        nullable: row.is_nullable === "YES",
        defaultValue: row.column_default,
        isPrimaryKey: row.is_primary_key === true,
        isForeignKey: !!fk,
        referencedTable: fk?.foreign_table_name,
        referencedColumn: fk?.foreign_column_name,
      });
    });

    // Add indexes (if available)
    indexes.forEach((idx) => {
      const table = tableMap.get(idx.tablename);
      if (table) {
        // Parse index definition to extract columns
        const columns = this.parseIndexColumns(idx.indexdef);
        table.indexes.push({
          name: idx.indexname,
          columns,
          unique: idx.indexdef.includes("UNIQUE"),
        });
      }
    });

    // Build relationships
    const relationships = foreignKeys.map((fk) => ({
      table: fk.table_name,
      column: fk.column_name,
      referencedTable: fk.foreign_table_name,
      referencedColumn: fk.foreign_column_name,
      type: "MANY_TO_ONE" as const, // Simplified, could be enhanced
    }));

    return {
      tables: Array.from(tableMap.values()),
      relationships,
    };
  }

  private parseIndexColumns(indexDef: string): string[] {
    // Simple regex to extract column names from index definition
    const match = indexDef.match(/\(([^)]+)\)/);
    if (match) {
      return match[1].split(",").map((col) => col.trim().replace(/"/g, ""));
    }
    return [];
  }

  // Generate a human-readable schema description
  private generateSchemaDescription(schema: DatabaseSchema): string {
    let description = "Database Schema:\n\n";

    schema.tables.forEach((table) => {
      description += `Table: ${table.name}\n`;
      description += "Columns:\n";

      table.columns.forEach((col) => {
        description += `  - ${col.name} (${col.type})`;
        if (col.isPrimaryKey) description += " [PRIMARY KEY]";
        if (col.isForeignKey)
          description += ` [FOREIGN KEY -> ${col.referencedTable}.${col.referencedColumn}]`;
        if (!col.nullable) description += " [NOT NULL]";
        description += "\n";
      });

      if (table.indexes.length > 0) {
        description += "Indexes:\n";
        table.indexes.forEach((idx) => {
          description += `  - ${idx.name} (${idx.columns.join(", ")})`;
          if (idx.unique) description += " [UNIQUE]";
          description += "\n";
        });
      }

      description += "\n";
    });

    if (schema.relationships.length > 0) {
      description += "Relationships:\n";
      schema.relationships.forEach((rel) => {
        description += `  - ${rel.table}.${rel.column} -> ${rel.referencedTable}.${rel.referencedColumn} (${rel.type})\n`;
      });
    }

    return description;
  }

  async generateSql(
    userQuery: string,
    model: string = "llama3.2:1b",
  ): Promise<string> {
    const schema = await this.fetchDatabaseSchema();
    const schemaDescription = this.generateSchemaDescription(schema);

    const prompt = `
You are a database expert assistant. Based on the following database schema, write a single, executable SQL query to answer the user's question.

- Only return the SQL query.
- Do not add any explanation, commentary, or markdown formatting like \`\`\`sql.
- Ensure the query is valid for a PostgreSQL database.

Schema:
${schemaDescription}

User Question: ${userQuery}

SQL Query:`;

    const response = await this.ollama.chat({
      model: model,
      messages: [{ role: "user", content: prompt }],
    });

    return response.message.content
      .replace(/```sql/g, "")
      .replace(/```/g, "")
      .trim();
  }

  async explainSql(
    sql: string,
    model: string = "llama3.2:1b",
  ): Promise<string> {
    const prompt = `
You are a database expert assistant. Explain the following SQL query in a single, concise sentence. Describe what it does from a business perspective, not the technical implementation.

SQL Query:
${sql}

Explanation:`;

    const response = await this.ollama.chat({
      model: model,
      messages: [{ role: "user", content: prompt }],
    });

    return response.message.content.trim();
  }

  async executeAndInterpret(
    sql: string,
    userQuery: string,
    model: string = "llama3.2:1b",
  ): Promise<string> {
    const queryResult = await this.executeQuery(sql);
    const schema = await this.fetchDatabaseSchema();
    const schemaDescription = this.generateSchemaDescription(schema);

    const prompt = `
You are a database expert assistant.
The user asked the following question: "${userQuery}".
Based on this, the following SQL query was executed:
\`\`\`sql
${sql}
\`\`\`
The query returned the following JSON result:
\`\`\`json
${JSON.stringify(queryResult, null, 2)}
\`\`\`
The database schema is:
${schemaDescription}

Provide a comprehensive, user-friendly answer to the original question based on the query result.
- If the result is a table of data, format it nicely using Markdown.
- If the result is a single value, state it clearly.
- Do not show the SQL query in your final response.
- Explain the answer as if you are talking to a non-technical user.

Answer:`;

    const response = await this.ollama.chat({
      model: model,
      messages: [{ role: "user", content: prompt }],
    });

    return response.message.content;
  }

  // Execute SQL queries (use with caution)
  async executeQuery(sql: string): Promise<any> {
    try {
      const result = await this.prisma.$queryRawUnsafe(sql);
      return result;
    } catch (error) {
      console.error("Error executing query:", error);
      throw new Error("Failed to execute query");
    }
  }

  // Get schema as JSON
  async getSchemaAsJson(): Promise<DatabaseSchema> {
    return await this.fetchDatabaseSchema();
  }

  // Cleanup
  async disconnect(): Promise<void> {
    await this.prisma.$disconnect();
  }
}
