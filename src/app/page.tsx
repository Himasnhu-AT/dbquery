"use client";

import DatabaseAgent from "@/components/database-agent";

export default function Home() {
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

        <DatabaseAgent />
      </div>
    </main>
  );
}
