import { DatabaseAgent } from "@/lib/database-agent";

// Initialize the agent with your database URL
const DATABASE_URL = process.env.DATABASE_URL;
const OLLAMA_HOST = process.env.OLLAMA_HOST;

let agent: DatabaseAgent | null = null;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function convertBigIntToString(obj: any): any {
  if (typeof obj === "bigint") {
    return obj.toString();
  } else if (Array.isArray(obj)) {
    return obj.map(convertBigIntToString);
  } else if (obj && typeof obj === "object") {
    return Object.fromEntries(
      Object.entries(obj).map(([k, v]) => [k, convertBigIntToString(v)]),
    );
  }
  return obj;
}

function getAgent(databaseUrl: string, ollamaHost: string): DatabaseAgent {
  // Re-initialize agent if connection details change or if it's null
  if (
    !agent ||
    agent.databaseUrl !== databaseUrl ||
    agent.ollamaHost !== ollamaHost
  ) {
    agent = new DatabaseAgent(databaseUrl, ollamaHost);
  }
  return agent;
}

export async function POST(request: Request) {
  try {
    const requestBody = await request.json();
    console.log("API Request Body:", JSON.stringify(requestBody, null, 2));

    const { query, action, model = "llama3.2:1b", sql, databaseUrl, ollamaHost } = requestBody;

    if (!databaseUrl) {
      console.error("Error: Database URL is required");
      return Response.json({ error: "Database URL is required" }, { status: 400 });
    }

    const dbAgent = getAgent(databaseUrl, ollamaHost || OLLAMA_HOST);

    if (!query && action !== "schema" && action !== "execute" && action !== "executeAndInterpret" && action !== "explainSql") {
      console.error("Error: Query or SQL is required for action:", action);
      return Response.json({ error: "Query or SQL is required" }, { status: 400 });
    }

    switch (action) {
      case "generateSql":
        console.log("Action: generateSql - Query:", query);
        const generatedSql = await dbAgent.generateSql(query, model);
        console.log("Generated SQL:", generatedSql);
        return Response.json({ sql: generatedSql });

      case "explainSql":
        console.log("Action: explainSql - SQL:", sql);
        if (!sql) {
          console.error("Error: SQL query is required for explanation");
          return Response.json({ error: "SQL query is required for explanation" }, { status: 400 });
        }
        const explanation = await dbAgent.explainSql(sql, model);
        console.log("SQL Explanation:", explanation);
        return Response.json({ explanation });

      case "execute":
        console.log("Action: execute - Query:", query);
        const result = await dbAgent.executeQuery(query);
        const safeResult = convertBigIntToString(result);
        console.log("Execution Result:", safeResult);
        return Response.json({ result: safeResult });

      case "executeAndInterpret":
        console.log("Action: executeAndInterpret - SQL:", sql, "User Query:", query);
        if (!sql) {
          console.error("Error: SQL query is required for execution and interpretation");
          return Response.json({ error: "SQL query is required for execution and interpretation" }, { status: 400 });
        }
        const interpretation = await dbAgent.executeAndInterpret(sql, query, model);
        console.log("Interpretation Result:", interpretation);
        return Response.json({ interpretation });

      case "schema":
        console.log("Action: schema");
        const schema = await dbAgent.getSchemaAsJson();
        console.log("Schema fetched successfully.");
        return Response.json({ schema });

      default:
        console.error("Error: Invalid action:", action);
        return Response.json({ error: "Invalid action" }, { status: 400 });
    }
  } catch (error) {
    console.error("API Error:", error);
    return Response.json(
      {
        error: "Internal server error",
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}
