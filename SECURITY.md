# 🔒 Security Architecture

## Overview

**TS Coverage Improver** implements **maximum security sandboxing** to protect against malicious code in analyzed repositories using **Anthropic Sandbox Runtime**.

This document describes our security architecture, threat model, and defense mechanisms.

---

## 🛡️ Security Features

1. Filesystem Isolation

2. Network Isolation

---

## 🔑 Token Management

### Current Approach (Assessment)

Tokens are managed simply for this take-home assessment:

**System Tokens:**
- `ANTHROPIC_API_KEY` - Environment variable, read on startup
- `GITHUB_TOKEN` - Provided via API request, kept in memory only during job execution

### Production Recommendation

For enterprise deployment, implement multi-layer token management:

**1. System Secrets (AWS Secrets Manager / GCP Secret Manager)**
- Store `ANTHROPIC_API_KEY`, `GITHUB_APP_PRIVATE_KEY`, `DB_ENCRYPTION_KEY`

**2. User Authentication (GitHub App vs PAT)**
- **Primary:** GitHub App with installation tokens (1hr expiry, auto-refresh)
- **Fallback:** Encrypted Personal Access Tokens in database (AES-256-GCM)

**4. AI Execution Security**
Instead of writing token to `.env` file:
```typescript
// Pass token directly to sandboxed process
const result = await enhancedSandbox.execute(command, {
  env: {
    ANTHROPIC_API_KEY: await secretsService.getAnthropicKey(),
    // Don't persist to disk
  },
});
```