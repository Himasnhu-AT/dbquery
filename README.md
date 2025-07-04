# Database AI Agent

A Next.js application that uses Prisma to analyze your database schema and provides AI-powered insights using Ollama.

## Features

- 🔍 **Schema Analysis**: Automatically fetch and analyze your database schema
- 🤖 **AI-Powered Chat**: Ask questions about your database structure
- 💾 **Multiple Database Support**: PostgreSQL, MySQL, SQLite
- 🎯 **Query Execution**: Execute SQL queries directly (with caution)
- 📊 **Visual Schema Display**: Browse tables, columns, and relationships
- ⚡ **Real-time Responses**: Powered by Ollama local AI models

## Prerequisites

1. **Node.js 18+** installed
2. **Ollama** running locally with a model (e.g., llama3.2:1b)
3. **Database** connection (PostgreSQL, MySQL, or SQLite)

## Quick Setup

### 1. Install Ollama and Pull a Model

```bash
# Install Ollama (macOS/Linux)
curl -fsSL https://ollama.ai/install.sh | sh

# Pull a model (choose one)
ollama pull llama3.2:1b
ollama pull codellama
ollama pull mistral
```

### 2. Clone and Install Dependencies

```bash
# Create new Next.js project
npx create-next-app@latest database-ai-agent --typescript --tailwind --eslint --app

# Navigate to project
cd database-ai-agent

# Install dependencies
npm install @prisma/client prisma ollama lucide-react
npm install @radix-ui/react-card @radix-ui/react-button @radix-ui/react-textarea
npm install @radix-ui/react-select @radix-ui/react-scroll-area @radix-ui/react-separator
npm install class-variance-authority clsx tailwind-merge
```

### 3. Setup Environment Variables

```bash
# Copy environment file
cp .env.example .env

# Edit .env with your database URL
DATABASE_URL="postgresql://username:password@localhost:5432/your_database"
OLLAMA_HOST="http://localhost:11434"
```

### 4. Setup Prisma

```bash
# Initialize Prisma
npx prisma init

# Pull existing database schema
npx prisma db pull

# Generate Prisma client
npx prisma generate
```

### 5. Start Development Server

```bash
# Start Ollama (if not already running)
ollama serve

# Start Next.js development server
npm run dev
```

Visit `http://localhost:3000` to use the application.

## Database URL Examples

### PostgreSQL

```
DATABASE_URL="postgresql://username:password@localhost:5432/database_name"
```

### MySQL

```
DATABASE_URL="mysql://username:password@localhost:3306/database_name"
```

### SQLite

```
DATABASE_URL="file:./dev.db"
```

## Usage

1. **Chat Interface**: Ask questions about your database schema
   - "What tables do I have?"
   - "Show me the relationship between users and orders"
   - "Generate a SQL query to find all active users"

2. **Schema Browser**: View your database structure visually
   - Browse tables and columns
   - See primary keys and foreign keys
   - View indexes and relationships

3. **Query Execution**: Execute SQL directly (use with caution)
   - Test queries before running in production
   - View results in real-time

## Project Structure

```
database-ai-agent/
├── app/
│   ├── api/database-agent/
│   │   └── route.ts              # API endpoint
│   ├── globals.css               # Global styles
│   ├── layout.tsx               # App layout
│   └── page.tsx                 # Main page
├── components/
│   ├── ui/                      # UI components
│   └── DatabaseAgent.tsx        # Main component
├── lib/
│   ├── database-agent.ts        # Core agent logic
│   └── utils.ts                 # Utility functions
├── prisma/
│   └── schema.prisma            # Prisma schema
├── .env                         # Environment variables
└── package.json
```

## Available Models

The application supports various Ollama models:

- **llama3.2:1b**: General purpose, good for explanations
- **codellama**: Specialized for code and SQL
- **mistral**: Fast and efficient
- **llama3.2**: Latest version with improvements

## Security Notes

- The SQL execution feature is powerful but dangerous
- Only execute trusted queries
- Consider disabling the execute feature in production
- Use environment variables for sensitive data

## Troubleshooting

### Ollama Connection Issues

```bash
# Check if Ollama is running
ollama list

# Start Ollama service
ollama serve
```

### Database Connection Issues

```bash
# Test database connection
npx prisma db pull

# Check Prisma client
npx prisma generate
```

### Missing Dependencies

```bash
# Install missing Radix UI components
npm install @radix-ui/react-slot @radix-ui/react-separator
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

MIT License - feel free to use in your projects!
