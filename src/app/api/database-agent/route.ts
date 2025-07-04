import { DatabaseAgent } from "@/lib/database-agent";

// Initialize the agent with your database URL
const DATABASE_URL = process.env.DATABASE_URL;
const OLLAMA_HOST = process.env.OLLAMA_HOST;

if (!DATABASE_URL) {
  throw new Error("NO DATABASE_URL present");
}

let agent: DatabaseAgent | null = null;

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

function getAgent(): DatabaseAgent {
  if (!agent) {
    agent = new DatabaseAgent(DATABASE_URL!, OLLAMA_HOST);
  }
  return agent;
}

export async function POST(request: Request) {
  try {
    const { query, action, model = "llama3.2:1b" } = await request.json();

    if (!query && action !== "schema") {
      return Response.json({ error: "Query is required" }, { status: 400 });
    }

    const dbAgent = getAgent();

    switch (action) {
      case "query":
        const response = await dbAgent.query(query, model);
        return Response.json({ response });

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
