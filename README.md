# TS Coverage Improver

Automatically improve TypeScript test coverage in GitHub repositories by generating comprehensive test files via AI and submitting them as pull requests.

## 🎯 Overview

TS Coverage Improver is a NestJS-based service that:
1. Analyzes test coverage of TypeScript repositories (via heuristic analysis)
2. Identifies files with coverage below 80%
3. Generates comprehensive tests using **Claude CLI** (Anthropic)
4. Creates pull requests with the generated tests
5. Provides both CLI and web dashboard interfaces

## 🏛️ Architecture

This project implements **Domain-Driven Design (DDD)** with clear separation of concerns:

```
├── Domain Layer          → Pure business logic (framework-independent)
├── Application Layer     → Use cases and orchestration
├── Infrastructure Layer  → External services (GitHub, Claude CLI, Database)
└── Presentation Layer    → REST API + CLI + React Dashboard
```

See [ARCHITECTURE.md](./ARCHITECTURE.md) for detailed architecture documentation.

## ✨ Features

### Functional
- ✅ GitHub repository analysis via API (no git cloning)
- ✅ File identification (coverage < 80%) using heuristic analysis
- ✅ AI-powered test generation (Claude CLI via Anthropic)
- ✅ Automated pull request creation
- ✅ Background job processing with progress tracking
- ✅ CLI and Web Dashboard interfaces

### Non-Functional
- ✅ **Security**: Sandboxed CLI execution (process isolation), secure token handling, no disk I/O
- ✅ **Scalability**: Job serialization per repository, API-only operations
- ✅ **Reliability**: Error handling and recovery
- ✅ **DDD Architecture**: Clean layer separation with ports & adapters

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ and pnpm
- **Claude CLI** installed (`npm install -g @anthropic-ai/cli`)
- **Anthropic API key** (get from https://console.anthropic.com/)
- GitHub personal access token (with `repo` scope)

### 1. Setup

```bash
# Clone repository
git clone <repo-url>
cd kraken

# Option A: Install all dependencies at once (recommended)
pnpm install:all

# Option B: Install individually
cd backend && pnpm install
cd ../frontend && pnpm install
cd ../test-repo && pnpm install && pnpm test:coverage
```

### 2. Configuration

Create `.env` in `backend/` (or copy from `.env.example`):

```bash
cd backend
cp .env.example .env
# Then edit .env with your credentials
```

**Required Environment Variables:**

```env
# ============================================================
# AI Configuration
# ============================================================
# Anthropic API Key for Claude CLI
# Get your API key from: https://console.anthropic.com/
ANTHROPIC_API_KEY=your_anthropic_api_key_here

# ============================================================
# GitHub Configuration
# ============================================================
# GitHub Personal Access Token
# Required for repository analysis and PR creation
# Create token at: https://github.com/settings/tokens
# Required scopes: repo (full control)
GITHUB_TOKEN=your_github_personal_access_token_here

# ============================================================
# Server Configuration (Optional)
# ============================================================
PORT=3000
DATABASE_PATH=./database.sqlite
NODE_ENV=development
FRONTEND_URL=http://localhost:5173
```

**Important Notes:**
- ✅ Both `ANTHROPIC_API_KEY` and `GITHUB_TOKEN` are **required**
- ✅ Server will validate env vars on startup and exit with error if missing
- ✅ Never commit `.env` to version control (already in `.gitignore`)

### 3. Run the Application

**Option A: REST API + Dashboard (Recommended)**

```bash
# Run both backend and frontend simultaneously
pnpm dev

# Or run individually:
# Terminal 1: Start backend
cd backend && pnpm start:dev

# Terminal 2: Start frontend
cd frontend && pnpm dev
```

Visit http://localhost:5173 for the dashboard.

**Option B: CLI**

```bash
cd backend

# Analyze a repository
pnpm cli analyze https://github.com/owner/repo --token ghp_xxxxx

# List low coverage files
pnpm cli list <repository-id>

# Trigger improvement
pnpm cli improve <file-id> --token ghp_xxxxx

# Check job status
pnpm cli status <job-id>
```

## 📖 Usage Examples

### CLI Usage

```bash
# Step 1: Analyze repository
$ pnpm cli analyze https://github.com/owner/repo --token ghp_xxxxx

✅ Analysis complete!

Repository: owner/repo
Repository ID: 550e8400-e29b-41d4-a716-446655440000
Total TypeScript files: 12
Files needing improvement (< 80%): 3

┌──────────────────────┬──────────┬────────┐
│ File Path            │ Coverage │ Status │
├──────────────────────┼──────────┼────────┤
│ src/calculator.ts    │ 20.00%   │ LOW    │
│ src/user-service.ts  │ 45.00%   │ MEDIUM │
│ src/validator.ts     │ 65.00%   │ MEDIUM │
└──────────────────────┴──────────┴────────┘

# Step 2: Improve a file
$ pnpm cli improve <file-id> --token ghp_xxxxx

✅ Job created successfully!

Job ID: 660e8400-e29b-41d4-a716-446655440001
File: src/calculator.ts
Status: PENDING

# Step 3: Check progress
$ pnpm cli status <job-id>

Job ID: 660e8400-e29b-41d4-a716-446655440001
Status: ✅ COMPLETED
File: src/calculator.ts
Progress: 100%

🎉 Pull Request: https://github.com/owner/repo/pull/42
```

### REST API Usage

```bash
# Analyze repository
curl -X POST http://localhost:3000/api/coverage/analyze \
  -H "Content-Type: application/json" \
  -d '{
    "repoUrl": "https://github.com/owner/repo",
    "githubToken": "ghp_xxxxx"
  }'

# Trigger improvement
curl -X POST http://localhost:3000/api/jobs/improve \
  -H "Content-Type: application/json" \
  -d '{
    "fileId": "<file-id>",
    "githubToken": "ghp_xxxxx"
  }'

# Check job status
curl http://localhost:3000/api/jobs/<job-id>
```

### Web Dashboard Usage

1. Open http://localhost:5173
2. Enter GitHub repository URL and access token
3. Click "Analyze Coverage"
4. View files needing improvement
5. Click "Improve" on any file
6. Monitor job progress in real-time
7. Click PR link when complete

## 📁 Project Structure

```
kraken/
├── backend/              # NestJS backend
│   ├── src/
│   │   ├── domain/       # Domain layer (pure business logic)
│   │   ├── application/  # Application layer (use cases)
│   │   ├── infrastructure/   # Infrastructure (DB, GitHub, OpenAI)
│   │   └── presentation/ # Presentation (API + CLI)
│   └── database.sqlite   # SQLite database
│
├── frontend/             # React dashboard
│   └── src/
│       ├── components/   # React components
│       ├── services/     # API service
│       └── types/        # TypeScript types
│
└── test-repo/            # Sample TypeScript project for testing
    └── src/              # Source files with low coverage
```

## 🔒 Security

- **Token Security**: GitHub tokens are never persisted, only used in-memory
- **Sandboxed Execution**: Repository cloning uses temporary directories with automatic cleanup
- **API Key Management**: OpenAI key stored in environment variables only
- **Input Validation**: All inputs validated using class-validator

## 📊 Data Flow

```
User Input (Repo URL)
    ↓
Analyze Repository Use Case
    ↓
GitHub Service (Clone Repo)
    ↓
Parse Coverage Report
    ↓
Domain Service (Identify Low Coverage Files)
    ↓
Save to SQLite
    ↓
Return Analysis Results
    ↓
User Triggers Improvement
    ↓
Create Job (PENDING)
    ↓
Job Queue (Serialized per repo)
    ↓
Job Processor
    ├→ Fetch file content
    ├→ OpenAI Service (Generate tests)
    ├→ GitHub Service (Create PR)
    └→ Update job status (COMPLETED)
```

## 🧪 Testing

```bash
# Run backend tests
cd backend
pnpm test

# Build backend
pnpm build

# Run test-repo coverage
cd test-repo
pnpm test:coverage
```

## 📚 Documentation

- [ARCHITECTURE.md](./ARCHITECTURE.md) - Detailed architecture and DDD design
- [DOMAIN_GLOSSARY.md](./DOMAIN_GLOSSARY.md) - Ubiquitous language and domain model
- [API.md](./API.md) - REST API documentation

## 🛠️ Technology Stack

**Backend:**
- NestJS (Node.js framework)
- TypeORM + SQLite
- **Claude CLI** (Anthropic AI)
- Octokit (GitHub API)
- nest-commander (CLI)
- Process isolation (child_process spawn)

**Frontend:**
- React 19 + TypeScript
- Vite
- Tailwind CSS

## 🤝 Contributing

This is a technical assessment project. See assignment requirements for evaluation criteria.

## 📝 License

MIT

## 👤 Author

Created for Kraken Technical Assessment
