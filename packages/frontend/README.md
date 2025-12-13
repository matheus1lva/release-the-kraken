# TS Coverage Improver - Frontend

Production-ready React dashboard for monitoring TypeScript test coverage improvements in real-time.

## 🚀 Quick Start

```bash
# Install dependencies
pnpm install

# Start development server
pnpm dev

# Build for production
pnpm build

# Preview production build
pnpm preview
```

## 🔧 Configuration

### Environment Variables

Create `.env` file:

```bash
VITE_API_URL=http://localhost:3000
```

### TanStack Query Config

**File:** `src/lib/query-client.ts`

```typescript
{
  staleTime: 5000,           // Cache fresh for 5s
  refetchInterval: 5000,     // Auto-refetch every 5s
  refetchOnWindowFocus: true,
  retry: 2,
}
```
## 🧪 Development

### Available Scripts

```bash
pnpm dev          # Start dev server (http://localhost:5173)
pnpm build        # Build for production
pnpm preview      # Preview production build
pnpm lint         # Run ESLint
```
