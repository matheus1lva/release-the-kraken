# TS Coverage Improver

Automatically improve TypeScript test coverage in GitHub repositories by generating comprehensive test files via AI and submitting them as pull requests.

## Overview

TS Coverage Improver is a NestJS-based service that:
1. Analyzes test coverage of TypeScript repositories (via real test execution with c8)
2. Identifies files with coverage below 80%
3. Generates comprehensive tests using **Claude CLI** (Anthropic)
4. Creates pull requests with the generated tests
5. Provides both CLI and web dashboard interfaces


## Test repo
[https://github.com/matheus1lva/testa/pulls?q=sort%3Aupdated-desc+is%3Apr+is%3Aopen](https://github.com/matheus1lva/testa/pulls)


## Quick Access

- [Future improvements](./FUTURE_IMPROVEMENTS.md)
- [Architecture](./ARCHITECTURE.md)

## Quick Start

### Prerequisites

- Node.js 18+ and pnpm
- **Claude CLI** installed (`npm install -g @anthropic-ai/claude-code`)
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
cd packages/backend && pnpm install
cd ../frontend && pnpm install
cd ../../test-repo && pnpm install && pnpm test:coverage
```

### 2. Configuration

Create `.env` in `packages/backend/` (or copy from `.env.example`):

```bash
cd packages/backend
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
- Both `ANTHROPIC_API_KEY` and `GITHUB_TOKEN` are **required**
- Server will validate env vars on startup and exit with error if missing
- Never commit `.env` to version control (already in `.gitignore`)

### 3. Run the Application

**Option A: REST API + Dashboard (Recommended)**

```bash
# Run both backend and frontend simultaneously
pnpm dev

# Or run individually:
# Terminal 1: Start backend
cd packages/backend && pnpm start:dev

# Terminal 2: Start frontend
cd packages/frontend && pnpm dev
```

Visit http://localhost:5173 for the dashboard.

**Option B: CLI**

```bash
cd packages/backend

# Analyze a repository
pnpm cli analyze https://github.com/owner/repo

# List low coverage files
pnpm cli list <repository-id>

# Trigger improvement for a repository
pnpm cli improve <repository-id>

# Check job status
pnpm cli status <job-id>
```

## Usage Examples

### CLI Usage

```bash
# Step 1: Analyze repository
$ pnpm cli analyze https://github.com/owner/repo

✅ Analysis complete!

Repository: owner/repo
Repository ID: 550e8400e29b41d4
Total TypeScript files: 12
Files needing improvement (< 80%): 3

┌──────────────────────┬──────────┬────────┐
│ File Path            │ Coverage │ Status │
├──────────────────────┼──────────┼────────┤
│ src/calculator.ts    │ 20.00%   │ LOW    │
│ src/user-service.ts  │ 45.00%   │ MEDIUM │
│ src/validator.ts     │ 65.00%   │ MEDIUM │
└──────────────────────┴──────────┴────────┘

# Step 2: Improve all low-coverage files
$ pnpm cli improve <repository-id>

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

### Web Dashboard Usage

1. Open http://localhost:5173
2. View analyzed repositories and their coverage stats
3. Click on a repository to see low-coverage files
4. Click "Improve" on any file to trigger AI test generation
5. Monitor job progress in real-time
6. Click PR link when complete

## Security

**Key Security Features:**

- **Sandbox Execution**: Claude CLI runs in Anthropic Sandbox Runtime with:
  - Filesystem restrictions (150+ denied paths including ~/.ssh, ~/.aws)
  - Network filtering (allow-only pattern for api.anthropic.com, github.com)
  - Unix socket blocking (prevents container escape)
  
- **Token Management**: 
  - GitHub tokens kept in memory only, never persisted
  - Anthropic API key via environment variables
  - Automatic cleanup of temporary files

- **Input Validation**: All inputs validated using class-validator

- **Job Isolation**: Each job runs in isolated temporary directory

## Technology Stack

**Backend:**
- NestJS (Node.js framework)
- TypeORM + SQLite
- **Claude CLI** (Anthropic AI) with Sandbox Runtime
- Octokit (GitHub API)
- nest-commander (CLI)
- c8 (Code Coverage)

**Frontend:**
- React 19 + TypeScript
- Vite
- Tailwind CSS
- TanStack Query (React Query)
