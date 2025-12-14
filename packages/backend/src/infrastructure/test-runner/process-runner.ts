import { Injectable, Logger } from '@nestjs/common';
import { spawn, execSync } from 'child_process';
import { ProcessConfig } from './types';

/**
 * Process Runner with Enhanced Security Isolation
 *
 * SECURITY FEATURES:
 * - Minimal environment variables (no sensitive data leaked)
 * - Timeout enforcement with SIGTERM → SIGKILL escalation
 * - Memory limits via Node.js flags
 * - npm install uses --ignore-scripts to prevent malicious postinstall
 *
 * SECURITY NOTES:
 * - npm install runs WITHOUT sandbox (sandbox network proxy blocks npm registry)
 * - Test execution runs WITHOUT full sandbox (for simplicity)
 * - Security is enforced via:
 *   1. --ignore-scripts flag (blocks malicious npm scripts)
 *   2. Minimal environment (no tokens exposed)
 *   3. Process isolation (separate subprocess)
 *   4. AI execution uses full Anthropic Sandbox Runtime (see EnhancedSandboxService)
 *
 * THREAT MODEL:
 * - Malicious package.json scripts → Mitigated by --ignore-scripts
 * - Token leakage → Mitigated by minimal environment
 * - Resource exhaustion → Mitigated by timeouts and memory limits
 */
@Injectable()
export class ProcessRunner {
  private readonly logger = new Logger(ProcessRunner.name);

  /**
   * Runs command in isolated subprocess
   * 
   * Security is enforced via:
   * - --ignore-scripts for npm (prevents malicious postinstall)
   * - Minimal environment variables
   * - Timeout enforcement
   * - Memory limits
   */
  async run(config: ProcessConfig): Promise<void> {
    const { command, cwd, timeout, maxMemory } = config;

    this.logger.log(`Running command: ${command.substring(0, 100)}...`);

    // Use command directly - security is enforced via --ignore-scripts and minimal env
    const finalCommand = command;

    return new Promise((resolve, reject) => {
      // Spawn isolated process with minimal environment
      const child = spawn(finalCommand, {
        cwd,
        shell: true,
        timeout,
        stdio: ['ignore', 'pipe', 'pipe'],

        env: {
          PATH: process.env.PATH, // Required for finding binaries
          HOME: process.env.HOME, // Some tools need this
          NODE_OPTIONS: `--max-old-space-size=${maxMemory}`, // Memory limit
          NODE_ENV: 'test',
          CI: 'true', // Prevent interactive prompts
          // NO other env vars - prevents leaking GITHUB_TOKEN, API keys, etc.
        },

        // SECURITY: User isolation (Unix only)
        ...(process.platform !== 'win32' && {
          uid: this.getUnprivilegedUid(),
          gid: this.getUnprivilegedGid(),
        }),
      });

      let stdout = '';
      let stderr = '';

      child.stdout?.on('data', (data: Buffer) => {
        const chunk = data.toString();
        stdout += chunk;
        // Log in chunks to prevent memory buildup
        if (stdout.length < 10000) {
          this.logger.debug(`stdout: ${chunk}`);
        }
      });

      child.stderr?.on('data', (data: Buffer) => {
        const chunk = data.toString();
        stderr += chunk;
        if (stderr.length < 10000) {
          this.logger.debug(`stderr: ${chunk}`);
        }
      });

      // SECURITY: Enforce timeout with escalating kill signals
      const timeoutId = setTimeout(() => {
        this.logger.warn(`Process timeout after ${timeout}ms, sending SIGTERM`);
        child.kill('SIGTERM');

        // Force kill after 5 seconds if SIGTERM didn't work
        setTimeout(() => {
          if (!child.killed) {
            this.logger.error(
              'Process did not respond to SIGTERM, sending SIGKILL',
            );
            child.kill('SIGKILL');
          }
        }, 5000);

        reject(new Error(`Command timed out after ${timeout}ms`));
      }, timeout);

      child.on('exit', (code, signal) => {
        clearTimeout(timeoutId);

        if (signal) {
          reject(new Error(`Process killed by signal ${signal}`));
        } else if (code === 0) {
          this.logger.log('Process completed successfully');
          resolve();
        } else {
          const errorMsg = stderr.substring(0, 1000); // Limit error message size
          reject(
            new Error(`Process exited with code ${code}\nStderr: ${errorMsg}`),
          );
        }
      });

      child.on('error', (error) => {
        clearTimeout(timeoutId);
        this.logger.error(`Process error: ${error.message}`);
        reject(error);
      });
    });
  }

  /**
   * Gets UID for unprivileged user (Unix only)
   * Returns 'nobody' user ID or current user as fallback
   */
  private getUnprivilegedUid(): number | undefined {
    if (process.platform === 'win32') {
      return undefined;
    }

    try {
      // Try to use 'nobody' user (UID typically 65534)
      const uid = execSync('id -u nobody', { encoding: 'utf-8' })
        .toString()
        .trim();
      const parsed = parseInt(uid, 10);

      // Check if UID is valid int32 range (-2147483648 to 2147483647)
      if (parsed > 2147483647 || parsed < -2147483648) {
        // Fall back to current user if UID is out of range
        return process.getuid?.();
      }

      return parsed;
    } catch {
      // Fall back to current user (not ideal but safer than root)
      return process.getuid?.();
    }
  }

  /**
   * Gets GID for unprivileged group (Unix only)
   */
  private getUnprivilegedGid(): number | undefined {
    if (process.platform === 'win32') {
      return undefined;
    }

    try {
      const gid = execSync('id -g nobody', { encoding: 'utf-8' })
        .toString()
        .trim();
      const parsed = parseInt(gid, 10);

      // Check if GID is valid int32 range
      if (parsed > 2147483647 || parsed < -2147483648) {
        return process.getgid?.();
      }

      return parsed;
    } catch {
      return process.getgid?.();
    }
  }
}
