// components/DatabaseAgent.tsx
import React, { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Database, MessageSquare, Code, Play, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface DatabaseSchema {
  tables: {
    name: string;
    columns: {
      name: string;
      type: string;
      nullable: boolean;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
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
    type: string;
  }[];
}

interface Message {
  id: string;
  type: "user" | "assistant";
  content: string;
  timestamp: Date;
  sql?: string; // Optional: for assistant messages containing generated SQL
  explanation?: string; // Optional: for assistant messages containing SQL explanation
  originalQuery?: string; // Optional: for assistant messages to store the original user query
}

interface DatabaseAgentProps {
  databaseUrl: string;
  ollamaHost: string;
  initialModel: string;
}

export default function DatabaseAgent({
  databaseUrl,
  ollamaHost,
  initialModel,
}: DatabaseAgentProps) {
  const [query, setQuery] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [schema, setSchema] = useState<DatabaseSchema | null>(null);
  const [selectedModel, setSelectedModel] = useState(initialModel);
  const [activeTab, setActiveTab] = useState<"chat" | "schema" | "execute">(
    "chat",
  );

  useEffect(() => {
    fetchSchema();
  }, []);

  const fetchSchema = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/database-agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "schema",
          databaseUrl,
          ollamaHost,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setSchema(data.schema);
      } else {
        throw new Error("Failed to fetch schema");
      }
    } catch (error) {
      console.error("Error fetching schema:", error);
      alert(
        "Failed to fetch database schema. Please check your database connection.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleQuery = async () => {
    if (!query.trim()) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      type: "user",
      content: query,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setLoading(true);

    try {
      // Step 1: Generate SQL
      const generateSqlResponse = await fetch("/api/database-agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query,
          action: "generateSql",
          model: selectedModel,
          databaseUrl,
          ollamaHost,
        }),
      });

      if (!generateSqlResponse.ok) {
        throw new Error("Failed to generate SQL");
      }
      const { sql } = await generateSqlResponse.json();

      // Step 2: Explain SQL
      const explainSqlResponse = await fetch("/api/database-agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sql,
          action: "explainSql",
          model: selectedModel,
          databaseUrl,
          ollamaHost,
        }),
      });

      if (!explainSqlResponse.ok) {
        throw new Error("Failed to explain SQL");
      }
      const { explanation } = await explainSqlResponse.json();

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: "assistant",
        content: `I've generated the following SQL query for your request:\n\n\`\`\`sql\n${sql}\n\`\`\`\n\nExplanation: ${explanation}\n\nWould you like me to execute this query?`,
        timestamp: new Date(),
        sql: sql,
        explanation: explanation,
        originalQuery: query,
      };
      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error) {
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: "assistant",
        content: "Sorry, I encountered an error processing your request.",
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setLoading(false);
      setQuery("");
    }
  };

  const handleExecute = async (sqlToExecute: string, originalQuery: string) => {
    setLoading(true);
    try {
      const response = await fetch("/api/database-agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: originalQuery,
          sql: sqlToExecute,
          action: "executeAndInterpret",
          model: selectedModel,
          databaseUrl,
          ollamaHost,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to execute and interpret query");
      }

      const { interpretation } = await response.json();
      const assistantMessage: Message = {
        id: (Date.now() + 2).toString(),
        type: "assistant",
        content: interpretation,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error) {
      const errorMessage: Message = {
        id: (Date.now() + 2).toString(),
        type: "assistant",
        content:
          "Sorry, I encountered an error executing or interpreting the query.",
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  const handleExecuteQuery = async () => {
    if (!query.trim()) return;

    setLoading(true);
    try {
      const response = await fetch("/api/database-agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query,
          action: "execute",
        }),
      });

      if (response.ok) {
        const data = await response.json();
        alert(
          `Query executed successfully. Result: ${JSON.stringify(data.result, null, 2)}`,
        );
      } else {
        throw new Error("Query execution failed");
      }
    } catch (error) {
      alert("Error executing query: " + (error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const renderSchemaTable = (table: any) => (
    <Card key={table.name} className="mb-4">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Database className="w-4 h-4" />
          {table.name}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          {table.columns.map((column: any) => (
            <div
              key={column.name}
              className="flex items-center gap-2 p-2 bg-gray-50 rounded"
            >
              <span className="font-medium">{column.name}</span>
              <Badge variant="outline">{column.type}</Badge>
              {column.isPrimaryKey && <Badge variant="default">PK</Badge>}
              {column.isForeignKey && (
                <Badge variant="secondary">
                  FK → {column.referencedTable}.{column.referencedColumn}
                </Badge>
              )}
              {!column.nullable && (
                <Badge variant="destructive">NOT NULL</Badge>
              )}
            </div>
          ))}
        </div>

        {table.indexes.length > 0 && (
          <div className="mt-4">
            <h4 className="font-medium mb-2">Indexes:</h4>
            {table.indexes.map((index: any) => (
              <div key={index.name} className="flex items-center gap-2 text-sm">
                <span>{index.name}</span>
                <Badge variant="outline">{index.columns.join(", ")}</Badge>
                {index.unique && <Badge variant="secondary">UNIQUE</Badge>}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );

  return (
    <div className="max-w-6xl mx-auto p-4 space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="w-6 h-6" />
            Database AI Agent
          </CardTitle>
          <CardDescription>
            Ask questions about your database schema and get AI-powered insights
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2 mb-4">
            <Button
              variant={activeTab === "chat" ? "default" : "outline"}
              onClick={() => setActiveTab("chat")}
            >
              <MessageSquare className="w-4 h-4 mr-2" />
              Chat
            </Button>
            <Button
              variant={activeTab === "schema" ? "default" : "outline"}
              onClick={() => setActiveTab("schema")}
            >
              <Database className="w-4 h-4 mr-2" />
              Schema
            </Button>
            <Button
              variant={activeTab === "execute" ? "default" : "outline"}
              onClick={() => setActiveTab("execute")}
            >
              <Code className="w-4 h-4 mr-2" />
              Execute SQL
            </Button>
          </div>

          {activeTab === "chat" && (
            <div className="space-y-4">
              <div className="flex gap-2">
                <Select value={selectedModel} onValueChange={setSelectedModel}>
                  <SelectTrigger className="w-48">
                    <SelectValue placeholder="Select model" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="llama3.2:1b">Llama 3.2:1b</SelectItem>
                    <SelectItem value="codellama">CodeLlama</SelectItem>
                    <SelectItem value="mistral">Mistral</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <ScrollArea className="h-96 p-4 border rounded">
                {messages.length === 0 ? (
                  <div className="text-center text-gray-500 mt-20">
                    Ask me anything about your database schema!
                  </div>
                ) : (
                  messages.map((message) => (
                    <div
                      key={message.id}
                      className={`mb-4 ${message.type === "user" ? "text-right" : "text-left"}`}
                    >
                      <div
                        className={`inline-block p-3 rounded-lg max-w-3xl ${
                          message.type === "user"
                            ? "bg-blue-500 text-white"
                            : "bg-gray-100 text-gray-900"
                        }`}
                      >
                        <pre className="whitespace-pre-wrap font-sans">
                          {message.content}
                        </pre>
                        {message.type === "assistant" && message.sql && (
                          <div className="mt-2 flex gap-2">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => setQuery(message.sql || "")}
                            >
                              Edit SQL
                            </Button>
                            <Button
                              variant="default"
                              size="sm"
                              onClick={() =>
                                handleExecute(message.sql || "", message.originalQuery || "")
                              }
                              disabled={loading}
                            >
                              {loading ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                "Execute SQL"
                              )}
                            </Button>
                          </div>
                        )}
                      </div>
                      <div className="text-xs text-gray-500 mt-1">
                        {message.timestamp.toLocaleTimeString()}
                      </div>
                    </div>
                  ))
                )}
              </ScrollArea>

              <div className="flex gap-2">
                <Textarea
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Ask about your database schema..."
                  className="flex-1"
                  rows={3}
                />
                <Button
                  onClick={handleQuery}
                  disabled={loading || !query.trim()}
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    "Send"
                  )}
                </Button>
              </div>
            </div>
          )}

          {activeTab === "schema" && (
            <div className="space-y-4">
              <Button onClick={fetchSchema} disabled={loading}>
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : null}
                Refresh Schema
              </Button>

              {schema && (
                <ScrollArea className="h-96">
                  <div className="space-y-4">
                    {schema.tables.map(renderSchemaTable)}

                    {schema.relationships.length > 0 && (
                      <Card>
                        <CardHeader>
                          <CardTitle>Relationships</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="space-y-2">
                            {schema.relationships.map((rel, index) => (
                              <div
                                key={index}
                                className="flex items-center gap-2 p-2 bg-gray-50 rounded"
                              >
                                <span>
                                  {rel.table}.{rel.column}
                                </span>
                                <span>→</span>
                                <span>
                                  {rel.referencedTable}.{rel.referencedColumn}
                                </span>
                                <Badge variant="outline">{rel.type}</Badge>
                              </div>
                            ))}
                          </div>
                        </CardContent>
                      </Card>
                    )}
                  </div>
                </ScrollArea>
              )}
            </div>
          )}

          {activeTab === "execute" && (
            <div className="space-y-4">
              <div className="text-sm text-red-600 bg-red-50 p-3 rounded">
                <strong>Warning:</strong> This will execute SQL queries directly
                on your database. Use with caution and only with trusted
                queries.
              </div>

              <Textarea
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Enter SQL query to execute..."
                className="font-mono"
                rows={6}
              />

              <Button
                onClick={handleExecuteQuery}
                disabled={loading || !query.trim()}
                variant="destructive"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : (
                  <Play className="w-4 h-4 mr-2" />
                )}
                Execute Query
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}