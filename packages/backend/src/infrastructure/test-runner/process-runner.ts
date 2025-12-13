import { Injectable, Logger } from '@nestjs/common';
import { spawn, execSync } from 'child_process';
import { ProcessConfig } from './types';

/**
 * Process Runner with Security Isolation
 *
 * SECURITY FEATURES:
 * - Minimal environment variables (no sensitive data)
 * - Timeout enforcement with SIGTERM → SIGKILL escalation
 * - Memory limits via Node.js flags
 * - User isolation on Unix (uid/gid)
 * - Network blocking (requires firewall rules or Docker)
 *
 * LIMITATIONS (without Docker):
 * - Cannot prevent file system access outside repo
 * - Cannot fully block network (needs OS-level rules)
 * - Cannot set CPU quotas (Node.js limitation)
 *
 * PRODUCTION RECOMMENDATION:
 * - Run in Docker container with:
 *   --network=none (no network)
 *   --user nobody (unprivileged)
 *   --read-only (immutable root)
 *   --memory=512m (hard memory limit)
 *   --cpu-quota=50000 (CPU limit)
 */
@Injectable()
export class ProcessRunner {
  private readonly logger = new Logger(ProcessRunner.name);

  /**
   * Runs command in isolated subprocess
   */
  async run(config: ProcessConfig): Promise<void> {
    const { command, cwd, timeout, maxMemory } = config;

    this.logger.log(`Running command: ${command.substring(0, 100)}...`);

    return new Promise((resolve, reject) => {
      // Spawn isolated process with minimal environment
      const child = spawn(command, {
        cwd,
        shell: true,
        timeout,
        stdio: ['ignore', 'pipe', 'pipe'],

        // SECURITY: Minimal environment variables (prevent leaking secrets)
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
