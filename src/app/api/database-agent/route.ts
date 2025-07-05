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
    const {
      query,
      action,
      model = "llama3.2:1b",
      sql,
      databaseUrl,
      ollamaHost,
    } = await request.json();

    if (!databaseUrl) {
      return Response.json(
        { error: "Database URL is required" },
        { status: 400 },
      );
    }

    const dbAgent = getAgent(databaseUrl, ollamaHost || OLLAMA_HOST);

    if (
      !query &&
      action !== "schema" &&
      action !== "execute" &&
      action !== "executeAndInterpret"
    ) {
      return Response.json({ error: "Query is required" }, { status: 400 });
    }

    switch (action) {
      case "generateSql":
        const generatedSql = await dbAgent.generateSql(query, model);
        return Response.json({ sql: generatedSql });

      case "explainSql":
        if (!sql) {
          return Response.json(
            { error: "SQL query is required for explanation" },
            { status: 400 },
          );
        }
        const explanation = await dbAgent.explainSql(sql, model);
        return Response.json({ explanation });

      case "executeAndInterpret":
        if (!sql) {
          return Response.json(
            { error: "SQL query is required for execution and interpretation" },
            { status: 400 },
          );
        }
        const interpretation = await dbAgent.executeAndInterpret(
          sql,
          query,
          model,
        );
        return Response.json({ interpretation });

      case "schema":
        const schema = await dbAgent.getSchemaAsJson();
        return Response.json({ schema });

      case "execute":
        const result = await dbAgent.executeQuery(query);
        const safeResult = convertBigIntToString(result);
        return Response.json({ result: safeResult });

      default:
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
