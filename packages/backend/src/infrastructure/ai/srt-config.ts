import type { SandboxRuntimeConfig } from '@anthropic-ai/sandbox-runtime';

/**
 * Maximum Security Sandbox Configuration

 */
export const MAXIMUM_SECURITY_CONFIG: SandboxRuntimeConfig = {
  // Network configuration: Allow-list based on Claude CLI firewall
  // Security: npm scripts disabled via --ignore-scripts flag
  network: {
    allowedDomains: [
      // Anthropic Services
      'api.anthropic.com',
      'statsig.anthropic.com',
      'claude.ai',

      // Version Control - GitHub
      'github.com',
      'www.github.com',
      'api.github.com',

      // Package Managers - JavaScript/Node
      'registry.npmjs.org',
      'www.npmjs.com',
      'www.npmjs.org',
      'npmjs.com',
      'npmjs.org',
      'yarnpkg.com',
      'registry.yarnpkg.com',
    ],
    deniedDomains: [],
  },

  filesystem: {
    denyRead: [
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

      '~/.netrc', // HTTP basic auth
      // NOTE: ~/.npmrc removed - needed for package installation
      // Security: npm registry access is already restricted via network allowlist
      '~/.yarnrc', // yarn config
      '~/.yarnrc.yml', // yarn v2+
      '~/.pypirc', // PyPI tokens
      '~/.gem/credentials', // RubyGems
      '~/.cargo/credentials', // Rust/Cargo
      '~/.config/gh/hosts.yml', // GitHub CLI
      '~/.gitconfig', // Git global config
      '~/.git-credentials', // Git credential store
      '~/.composer/auth.json', // PHP Composer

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

      '/bin/**',
      '/sbin/**',
      '/usr/local/sbin/**',
    ],

    allowWrite: [
      // System temp directories
      '/tmp',
      '/var/tmp',
    ],

    denyWrite: [
      // Prevent writing to shell configs (backdoor persistence)
      '.bashrc',
      '.bash_profile',
      '.zshrc',
      '.zprofile',
      '.profile',
      '.bash_logout',

      // Prevent SSH/credentials writes
      '**/.ssh/*',
      '**/.ssh/**',
      '**/.aws/*',
      '**/.aws/**',
    ],
  },

  ignoreViolations: {
    '*': [
      '/usr/bin',
      '/usr/local/bin',
      '*/node_modules', // Broad pattern for node_modules
    ],

    // git might try to access these (read-only, generally safe)
    git: ['/usr/lib', '/Library', '/private/tmp'],

    // npm/pnpm/yarn need to access their configs and cache
    npm: ['~/.npm', '~/.npmrc'],
    pnpm: ['~/.npm', '~/.npmrc', '~/.pnpm-state.json', '~/.local/share/pnpm'],
    yarn: ['~/.npm', '~/.npmrc', '~/.yarnrc'],

    // node/c8/jest need access to globally installed modules
    node: ['/usr/local/lib/node_modules', '~/.npm'],
    c8: ['/usr/local/lib/node_modules', '~/.npm'],
    jest: ['/usr/local/lib/node_modules', '~/.npm'],

    // Claude CLI must access its config for API key
    claude: ['~/.claude', '~/.claude/**'],
  },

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
      allowWrite: [
        ...(baseConfig.filesystem.allowWrite || []),
        workspacePath, // Allow writes to job-specific workspace
        `${workspacePath}/**`, // Allow writes to subdirectories
      ],
    },
  };
}

/**
 * Get sandbox config by profile name
 */
export function getSandboxConfig(): SandboxRuntimeConfig {
  return MAXIMUM_SECURITY_CONFIG;
}
