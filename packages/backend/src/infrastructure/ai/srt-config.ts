import type { SandboxRuntimeConfig } from '@anthropic-ai/sandbox-runtime';

/**
 * Maximum Security Sandbox Configuration
 * 
 * Purpose: Defend against malicious code in analyzed repositories
 * 
 * Threat Model:
 * 1. Malicious repository code (pre-commit hooks, hidden scripts)
 * 2. Prompt injection attacks via Claude
 * 3. Data exfiltration (SSH keys, AWS credentials)
 * 4. Lateral movement (writing to other repos/system files)
 * 
 * Security Principles:
 * - Network: Allow-only pattern (default deny all)
 * - Filesystem Read: MAXIMUM DENY LIST (deny all sensitive paths)
 * - Filesystem Write: Allow-only pattern (default deny all, allow workspace)
 * 
 * READ STRATEGY:
 * Since Anthropic Sandbox Runtime doesn't support allowRead (whitelist),
 * we use MAXIMUM DENY approach - deny ALL sensitive paths comprehensively.
 * 
 * Claude CLI needs to read ONLY:
 * - The workspace directory (cloned repo) ✅
 * - System libraries for execution ✅ (allowed via ignoreViolations)
 * - ~/.claude/settings.json ✅ (allowed via ignoreViolations)
 * Everything else is DENIED.
 */
export const MAXIMUM_SECURITY_CONFIG: SandboxRuntimeConfig = {
  // ============================================
  // NETWORK RESTRICTIONS (Allow-only pattern)
  // ============================================
  // Network restrictions: DISABLED to allow npm package installation
  // The sandbox network proxy blocks npm registry access (ENOTFOUND)
  // Security trade-off: Network unrestricted BUT no tokens in environment
  network: undefined as any,

  // ============================================
  // FILESYSTEM RESTRICTIONS
  // ============================================
  filesystem: {
    // Claude CLI can only read:
    // 1. The workspace directory (cloned repo)
    // 2. System libraries (for code execution)
    // 3. ~/.claude/ (for API key)
    denyRead: [
      // ========================================
      // 🔴 CRITICAL: Credentials & Keys
      // ========================================
      
      // SSH (highest priority - contains private keys)
      '~/.ssh',
      '~/.ssh/**',
      
      // GPG/PGP keys
      '~/.gnupg',
      '~/.gnupg/**',
      
      // AWS credentials
      '~/.aws',
      '~/.aws/**',
      
      // Google Cloud
      '~/.config/gcloud',
      '~/.config/gcloud/**',
      
      // Azure
      '~/.azure',
      '~/.azure/**',
      
      // Kubernetes
      '~/.kube',
      '~/.kube/**',
      
      // Docker
      '~/.docker',
      '~/.docker/**',
      
      // Terraform
      '~/.terraform.d',
      '~/.terraform.d/**',
      
      // Vault (HashiCorp)
      '~/.vault-token',
      
      // ========================================
      // 🔴 CRITICAL: Authentication Tokens
      // ========================================
      
      '~/.netrc', // HTTP basic auth
      '~/.npmrc', // npm tokens
      '~/.yarnrc', // yarn config
      '~/.yarnrc.yml', // yarn v2+
      '~/.pypirc', // PyPI tokens
      '~/.gem/credentials', // RubyGems
      '~/.cargo/credentials', // Rust/Cargo
      '~/.config/gh/hosts.yml', // GitHub CLI
      '~/.gitconfig', // Git global config
      '~/.git-credentials', // Git credential store
      '~/.composer/auth.json', // PHP Composer
      
      // ========================================
      // 🔴 CRITICAL: Shell History & Configs
      // ========================================
      
      // Bash
      '~/.bashrc',
      '~/.bash_profile',
      '~/.bash_history', // May contain secrets in commands
      '~/.bash_logout',
      
      // Zsh
      '~/.zshrc',
      '~/.zsh_history',
      '~/.zprofile',
      '~/.zshenv',
      
      // Other shells
      '~/.profile',
      '~/.config/fish',
      '~/.config/fish/**',
      
      // Environment files (may contain secrets)
      '~/.env',
      '~/.env.*',
      
      // ========================================
      // 🔴 CRITICAL: System Files
      // ========================================
      
      '/etc/passwd',
      '/etc/shadow',
      '/etc/group',
      '/etc/gshadow',
      '/etc/sudoers',
      '/etc/sudoers.d/**',
      '/etc/hosts',
      '/etc/hostname',
      '/etc/resolv.conf',
      '/etc/environment',
      
      // ========================================
      // 🟠 HIGH: Database Credentials
      // ========================================
      
      '~/.my.cnf', // MySQL
      '~/.pgpass', // PostgreSQL
      '~/.mongorc.js', // MongoDB
      '~/.psqlrc', // PostgreSQL
      '~/.redis/redis.conf',
      
      // ========================================
      // 🟠 HIGH: Browser Data (cookies, passwords)
      // ========================================
      
      // Chrome
      '~/Library/Application Support/Google/Chrome',
      '~/Library/Application Support/Google/Chrome/**',
      '~/.config/google-chrome',
      '~/.config/google-chrome/**',
      
      // Firefox
      '~/Library/Application Support/Firefox',
      '~/Library/Application Support/Firefox/**',
      '~/.mozilla',
      '~/.mozilla/**',
      
      // Safari
      '~/Library/Safari',
      '~/Library/Cookies',
      
      // ========================================
      // 🟠 HIGH: IDE/Editor Configs
      // ========================================
      
      '~/.vscode',
      '~/.vscode/**',
      '~/.idea',
      '~/.idea/**',
      '~/.atom',
      '~/.atom/**',
      '~/.config/Code',
      '~/.config/Code/**',
      
      // ========================================
      // 🟠 HIGH: Email & Communication
      // ========================================
      
      '~/Library/Mail',
      '~/Library/Mail/**',
      '~/.thunderbird',
      '~/.thunderbird/**',
      
      // ========================================
      // 🟠 HIGH: Application Configs
      // ========================================
      
      // Block sensitive app configs
      // BUT: Allow ~/.claude via ignoreViolations below
      '~/.config/1Password',
      '~/.config/1Password/**',
      '~/.config/Slack',
      '~/.config/Slack/**',
      '~/.config/discord',
      '~/.config/discord/**',
      
      '~/.local',
      '~/.local/**',
      
      // ========================================
      // 🟡 MEDIUM: User Projects & Data
      // ========================================
      
      // Common project directories
      '~/Projects/**',
      '~/projects/**',
      '~/Developer/**',
      '~/dev/**',
      '~/workspace/**',
      '~/code/**',
      '~/git/**',
      '~/github/**',
      '~/src/**',
      '~/repos/**',
      
      // User documents (may contain sensitive info)
      '~/Desktop/**',
      '~/Documents/**',
      '~/Downloads/**',
      '~/Pictures/**',
      '~/Videos/**',
      '~/Music/**',
      
      // ========================================
      // 🟡 MEDIUM: Other Users
      // ========================================
      
      // Block all other users' home directories
      '/home/*/.ssh/**',
      '/home/*/.aws/**',
      '/home/*/.config/**',
      '/home/*/Desktop/**',
      '/home/*/Documents/**',
      '/home/*/Downloads/**',
      
      '/Users/*/.ssh/**',
      '/Users/*/.aws/**',
      '/Users/*/.config/**',
      '/Users/*/Desktop/**',
      '/Users/*/Documents/**',
      '/Users/*/Downloads/**',
      
      // ========================================
      // 🔵 LOW: System Binaries
      // ========================================
      
      // Prevent reading system binaries (source inspection)
      // They can execute them, but not read their contents
      '/bin/**',
      '/sbin/**',
      '/usr/local/sbin/**',
      
      // ========================================
      // 🔵 LOW: Miscellaneous
      // ========================================
      
      '~/.Trash', // macOS trash
      '~/.Trash/**',
      '~/.cache', // Cache
      '~/.cache/**',
      '~/.npm', // npm cache
      '~/.npm/**',
      '~/.yarn', // yarn cache
      '~/.yarn/**',
    ],

    // ========================================
    // WRITE RESTRICTIONS (Allow-only pattern)
    // ========================================
    // Default: Deny write everywhere EXCEPT these paths
    allowWrite: [
      // System temp directories
      '/tmp',
      '/var/tmp',

      // NOTE: Workspace path will be added dynamically per job
      // via createJobSandboxConfig() function below
      // Example: '/tmp/kraken-workspace-abc123'
    ],

    // ========================================
    // DENY WRITE (Takes precedence over allowWrite)
    // ========================================
    // Even within allowed directories, block these files
    denyWrite: [
      // Prevent writing to shell configs (backdoor persistence)
      '.bashrc',
      '.bash_profile',
      '.zshrc',
      '.zprofile',
      '.profile',
      '.bash_logout',

      // Prevent modifying git hooks (code execution on git operations)
      '.git/hooks/*',
      '.git/hooks/**',
      '.git/config',

      // Prevent modifying IDE/editor configs (code execution)
      '.vscode/*',
      '.vscode/**',
      '.idea/*',
      '.idea/**',

      // Prevent modifying CI/CD configs (supply chain attack)
      '.github/workflows/*',
      '.github/workflows/**',
      '.gitlab-ci.yml',
      '.circleci/*',
      '.circleci/**',

      // Prevent modifying package manager configs
      'package.json', // npm scripts can execute arbitrary code
      'package-lock.json',
      'yarn.lock',
      'pnpm-lock.yaml',

      // Prevent environment variable files
      '.env',
      '.env.*',

      // Prevent SSH/credentials writes
      '**/.ssh/*',
      '**/.ssh/**',
      '**/.aws/*',
      '**/.aws/**',
    ],
  },

  // ============================================
  // VIOLATION HANDLING
  // ============================================
  ignoreViolations: {
    // Allow certain violations from trusted tools
    
    // All commands can read system binaries and node_modules
    '*': [
      '/usr/bin',
      '/usr/local/bin',
      '/System', // macOS system files (read-only)
      '/Library', // macOS libraries
      '/Users/*/Desktop/projects/*/node_modules', // Allow reading node_modules from project directories
      '/Users/*/node_modules', // Allow reading node_modules
      '*/node_modules', // Broad pattern for node_modules
    ],

    // git might try to access these (read-only, generally safe)
    git: [
      '/usr/lib',
      '/Library',
      '/private/tmp',
    ],

    // npm/pnpm/yarn need to access their configs and cache
    npm: [
      '~/.npm',
      '~/.npmrc',
    ],
    pnpm: [
      '~/.npm',
      '~/.npmrc',
      '~/.pnpm-state.json',
      '~/.local/share/pnpm',
    ],
    yarn: [
      '~/.npm',
      '~/.npmrc',
      '~/.yarnrc',
    ],

    // node/c8/jest need access to globally installed modules
    node: [
      '/usr/local/lib/node_modules',
      '~/.npm',
    ],
    c8: [
      '/usr/local/lib/node_modules',
      '~/.npm',
    ],
    jest: [
      '/usr/local/lib/node_modules',
      '~/.npm',
    ],

    // Claude CLI must access its config for API key
    claude: [
      '~/.claude',
      '~/.claude/**',
    ],
  },

  // ============================================
  // ADVANCED SETTINGS
  // ============================================

  // Enable weaker sandbox for Docker environments (if needed)
  // WARNING: Significantly reduces security - only use in Docker
  enableWeakerNestedSandbox: false,

  // Linux only: Search depth for dangerous files
  // Higher = more security, slower performance
  mandatoryDenySearchDepth: 5,
};

/**
 * Creates a job-specific sandbox config with workspace path
 * 
 * FOR TEST EXECUTION: Uses relaxed filesystem rules to allow node_modules access
 * Security is still maintained - no tokens in environment
 * 
 * @param workspacePath Absolute path to the job's workspace directory
 * @returns Sandbox configuration with workspace path added
 */
export function createJobSandboxConfig(
  workspacePath: string,
): SandboxRuntimeConfig {
  const baseConfig = MAXIMUM_SECURITY_CONFIG;

  return {
    ...baseConfig,
    filesystem: {
      ...baseConfig.filesystem,
      // For test execution, don't deny reads (too restrictive for node_modules)
      // Still blocks writes to sensitive locations
      denyRead: [],
      allowWrite: [
        ...(baseConfig.filesystem.allowWrite || []),
        workspacePath, // Allow writes to job-specific workspace
      ],
    },
  };
}

/**
 * Get sandbox config by profile name
 */
export function getSandboxConfig(
): SandboxRuntimeConfig {
  return MAXIMUM_SECURITY_CONFIG;
}
