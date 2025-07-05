// components/ConnectionManager.tsx
import React, { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface ConnectionManagerProps {
  onConnect: (databaseUrl: string, ollamaHost: string, model: string) => void;
}

export default function ConnectionManager({
  onConnect,
}: ConnectionManagerProps) {
  const [databaseUrl, setDatabaseUrl] = useState(
    process.env.NEXT_PUBLIC_DATABASE_URL || "",
  );
  const [ollamaHost, setOllamaHost] = useState(
    process.env.NEXT_PUBLIC_OLLAMA_HOST || "http://localhost:11434",
  );
  const [selectedModel, setSelectedModel] = useState("llama3.2:1b");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConnect = async () => {
    setError(null);
    setLoading(true);
    try {
      // Test connection by fetching schema
      const response = await fetch("/api/database-agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "schema",
          databaseUrl,
          ollamaHost,
          model: selectedModel,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(
          errorData.message || "Failed to connect and fetch schema.",
        );
      }

      onConnect(databaseUrl, ollamaHost, selectedModel);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto p-4">
      <Card>
        <CardHeader>
          <CardTitle>Connect to your Database</CardTitle>
          <CardDescription>
            Enter your database connection details and Ollama host.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="databaseUrl">Database URL</Label>
            <Input
              id="databaseUrl"
              type="text"
              placeholder="e.g., postgresql://user:password@host:port/database"
              value={databaseUrl}
              onChange={(e) => setDatabaseUrl(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="ollamaHost">Ollama Host</Label>
            <Input
              id="ollamaHost"
              type="text"
              placeholder="e.g., http://localhost:11434"
              value={ollamaHost}
              onChange={(e) => setOllamaHost(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="ollamaModel">Ollama Model</Label>
            <Select value={selectedModel} onValueChange={setSelectedModel}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select model" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="llama3.2:1b">Llama 3.2:1b</SelectItem>
                <SelectItem value="codellama">CodeLlama</SelectItem>
                <SelectItem value="mistral">Mistral</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {error && <p className="text-red-500 text-sm">{error}</p>}
          <Button onClick={handleConnect} disabled={loading || !databaseUrl}>
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin mr-2" />
            ) : (
              "Test Connection & Connect"
            )}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
