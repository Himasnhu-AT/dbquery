"use client";

import { useState } from "react";
import DatabaseAgent from "@/components/database-agent";
import ConnectionManager from "@/components/connection-manager";

export default function Home() {
  const [isConnected, setIsConnected] = useState(false);
  const [connectionDetails, setConnectionDetails] = useState({
    databaseUrl: "",
    ollamaHost: "",
    model: "",
  });

  const handleConnect = (
    databaseUrl: string,
    ollamaHost: string,
    model: string,
  ) => {
    setConnectionDetails({ databaseUrl, ollamaHost, model });
    setIsConnected(true);
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="container mx-auto py-8">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            Database AI Agent
          </h1>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto">
            Connect your database and get AI-powered insights, schema analysis,
            and query assistance
          </p>
        </div>

        {!isConnected ? (
          <ConnectionManager onConnect={handleConnect} />
        ) : (
          <DatabaseAgent
            databaseUrl={connectionDetails.databaseUrl}
            ollamaHost={connectionDetails.ollamaHost}
            initialModel={connectionDetails.model}
          />
        )}
      </div>
    </main>
  );
}
