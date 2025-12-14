# Security Architecture

This document describes the security architecture, threat model, and defense mechanisms implemented in **TS Coverage Improver**.

## Overview

TS Coverage Improver implements **defense-in-depth security** to protect against malicious code in analyzed repositories. The system uses multiple layers of protection including sandboxing, token isolation, and automatic cleanup.

---

## Threat Model

### Primary Threats

1. **Malicious Repository Code**: Analyzed repositories may contain code designed to:
   - Steal tokens or API keys
   - Access sensitive files (~/.ssh, ~/.aws)
   - Exfiltrate data via network
   - Execute arbitrary commands on the host

2. **Token Leakage**: API keys and GitHub tokens could be exposed via:
   - Logging
   - Error messages
   - Environment variable dumps
   - File system artifacts

3. **Resource Exhaustion**: Malicious code could attempt:
   - Infinite loops
   - Memory exhaustion
   - Disk filling

---

## Security Layers

### Layer 1: Anthropic Sandbox Runtime (AI Execution)

**AI CLI operations** run inside **Anthropic Sandbox Runtime** (srt), providing OS-level isolation. This is where the primary security risk lies - AI-generated code execution.

> **Note:** Package installation (`npm install`) runs outside the sandbox because the sandbox network proxy blocks npm registry access. Security for npm is enforced via `--ignore-scripts` flag instead.

**Filesystem Restrictions:**
- Deny access to sensitive paths:
  - `~/.ssh/*` (SSH keys)
  - `~/.aws/*` (AWS credentials)
  - `~/.config/*` (Config files)
  - `~/.gnupg/*` (GPG keys)
  - `/etc/passwd`, `/etc/shadow`
  - Shell configuration files (`.bashrc`, `.zshrc`, etc.)
  - Git hooks and configuration
  - Many more (150+ denied paths)

- Allow only workspace directory for read/write

**Network Restrictions:**
- Allow-only pattern (default deny all):
  - `api.anthropic.com`, `*.anthropic.com` (AI API)
  - `github.com`, `api.github.com`, `*.github.com` (Repository access)
  - `registry.npmjs.org`, `*.npmjs.org` (npm packages)
  - `registry.yarnpkg.com` (Yarn packages)
  - `cdn.jsdelivr.net`, `unpkg.com` (Package CDNs)
- All other network access blocked
- Unix socket blocking (prevents Docker escape)

**Implementation:**
```typescript
// infrastructure/ai/srt-config.ts
export function createJobSandboxConfig(workspacePath: string): SandboxConfig {
  return {
    filesystem: {
      allowWrite: [workspacePath],
      denyRead: SENSITIVE_PATHS, // 150+ denied paths
    },
    network: {
      allowedDomains: [
        'api.anthropic.com', '*.anthropic.com',
        'github.com', 'api.github.com',
        'registry.npmjs.org', // npm registry
      ],
      blockUnixSockets: true,
    },
  };
}
```

**npm Script Protection:**
- All package installations use `--ignore-scripts` flag
- Prevents malicious postinstall/preinstall scripts from executing
- Example: `npm install --ignore-scripts`

### Layer 2: Process Isolation

Claude CLI runs in a separate child process with controlled environment:

```typescript
// infrastructure/ai/sandbox.service.ts
const child = spawn(command, args, {
  cwd: workspacePath,
  env: sanitizedEnv,  // Only necessary env vars
  timeout: 120000,     // 2 minute timeout
  maxBuffer: 10 * 1024 * 1024,  // 10MB output limit
});
```

**Protections:**
- Separate process space from parent
- Controlled environment variables
- Execution timeout (2 minutes)
- Output buffer limits

### Layer 3: Token Management

**GitHub Token:**
- Passed via API request, never stored in database
- Kept in memory only during job execution
- Not written to any files (except temporary .env in sandbox)
- Cleared after job completion

**Anthropic API Key:**
- Stored in server environment variables only
- Passed to sandbox via `.claude/settings.json` apiKeyHelper
- Sandbox network filtering prevents exfiltration
- Cleaned up after job completion

**Implementation:**
```typescript
// infrastructure/queue/job-processor.service.ts
private async setupClaudeConfig(repoPath: string): Promise<void> {
  // Create .env in cloned repo (isolated workspace)
  await fs.writeFile(
    path.join(repoPath, '.env'),
    `ANTHROPIC_API_KEY=${process.env.ANTHROPIC_API_KEY}\n`,
    'utf-8',
  );
  
  // Ensure .env is in .gitignore
  // ... gitignore handling ...
  
  // Create apiKeyHelper that reads from .env
  const settings = {
    apiKeyHelper: 'source .env && echo $ANTHROPIC_API_KEY',
  };
  // ... write settings.json ...
}
```

### Layer 4: RAM Disk Isolation

Temporary files are stored on a RAM disk (on supported platforms):

**Benefits:**
- Data never persists to physical disk
- Automatic cleanup on process termination
- Faster I/O for analysis operations
- Isolated from host filesystem

**Configuration:**
```bash
RAMDISK_ENABLED=true
RAMDISK_SIZE_MB=4096
RAMDISK_NAME=kraken-temp
```

### Layer 5: Automatic Cleanup

All temporary files are cleaned up via `finally` blocks:

```typescript
// application/use-cases/analyze-repository.use-case.ts
try {
  // Clone, analyze, etc.
} finally {
  // CRITICAL: Always cleanup temp directory
  if (tempRepoPath) {
    await this.githubService.cleanup(tempRepoPath);
  }
}
```

**Cleanup Guarantees:**
- Repository clones are always deleted
- RAM disk is unmounted on shutdown
- No sensitive data persists after job completion

---

## Job Serialization

Jobs are serialized per repository to prevent:
- Race conditions
- Resource contention
- Concurrent access to same repository

```typescript
// infrastructure/queue/job-queue.service.ts
export class JobQueueService {
  private readonly repositoryQueues = new Map<string, string[]>();
  private readonly activeJobs = new Map<string, string>();
  
  async enqueue(job: ImprovementJob, processor: Function): Promise<void> {
    // Only one job per repository at a time
    if (!this.activeJobs.has(repositoryId)) {
      await this.processNext(repositoryId);
    }
  }
}
```

---

## Input Validation

All inputs are validated using **class-validator**:

```typescript
// application/dto/analyze-repository.dto.ts
export class AnalyzeRepositoryDto {
  @IsUrl()
  @IsNotEmpty()
  repoUrl: string;

  @IsString()
  @IsOptional()
  githubToken?: string;
}
```

---

## Security Best Practices

### For Operators

1. **Environment Variables:**
   - Never commit `.env` files
   - Use strong, unique API keys
   - Rotate keys periodically

2. **Network:**
   - Run behind reverse proxy (nginx, etc.)
   - Use HTTPS in production
   - Limit API access to trusted networks

3. **Monitoring:**
   - Watch for failed jobs (potential attacks)
   - Monitor resource usage
   - Log security events

### For Users

1. **Token Scope:**
   - Create tokens with minimal required scope
   - Use separate tokens for this service
   - Revoke tokens if compromised

2. **Repository Trust:**
   - Only analyze trusted repositories
   - Review generated PRs before merging
   - Be cautious with public repositories

---

## Production Recommendations

For enterprise deployment, consider:

### 1. Secret Management

Use AWS Secrets Manager or similar:

```typescript
// Instead of environment variables
const apiKey = await secretsService.getAnthropicApiKey();
```

### 2. GitHub App

Use GitHub App instead of Personal Access Tokens:
- Automatic token rotation (1hr expiry)
- Fine-grained permissions
- Installation-level access

### 3. Container Isolation

Run each job in a separate container:
- Complete process isolation
- Network namespace separation
- Resource limits (cgroups)

### 4. Audit Logging

Log all security-relevant events:
- Job creation/completion
- Token usage
- Sandbox violations
- Cleanup operations

---

## Security Contacts

For security issues:
- Create a private security advisory on GitHub
- Do not disclose publicly until fixed

---

## Changelog

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | 2024-01 | Initial security architecture |
| 1.1 | 2024-12 | Added Anthropic Sandbox Runtime |
| 1.2 | 2024-12 | Added RAM disk isolation |
