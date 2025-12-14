import { Injectable, Logger } from '@nestjs/common';
import { spawn, ChildProcess } from 'child_process';

export interface CLIExecutionOptions {
  command: string;
  args: string[];
  workspaceId: string;
  workspacePath: string;
  timeout: number;
  env?: Record<string, string>;
  stdin?: string;
}

export interface CLIExecutionResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  executionTime: number;
}

/**
 * Sandbox Service (Infrastructure Layer)
 * Executes external CLI commands in isolated environment
 *
 * Security features:
 * 1. Process spawned with minimal environment variables
 * 2. Working directory restricted to workspace
 * 3. Timeout enforcement (SIGTERM → SIGKILL)
 * 4. No access to parent process memory
 * 5. Limited permissions (runs as current user)
 * 6. stdout/stderr captured and logged
 *
 * Note: For production, consider Docker containers for stronger isolation
 */
@Injectable()
export class SandboxService {
  private readonly logger = new Logger(SandboxService.name);

  /**
   * Executes CLI command in sandboxed environment
   *
   * @param options CLI execution options
   * @returns Execution result with stdout, stderr, exit code
   * @throws Error if execution fails or times out
   */
  async executeCLI(options: CLIExecutionOptions): Promise<CLIExecutionResult> {
    this.logger.log(
      `Executing ${options.command} in sandbox (workspace: ${options.workspaceId})`,
    );
    this.logger.debug(`[Sandbox] Command: ${options.command}`);
    this.logger.debug(`[Sandbox] Args: ${JSON.stringify(options.args)}`);
    this.logger.debug(`[Sandbox] Workspace path: ${options.workspacePath}`);
    this.logger.debug(`[Sandbox] Timeout: ${options.timeout}ms`);
    this.logger.debug(`[Sandbox] UID: ${process.getuid?.()}`);
    this.logger.debug(`[Sandbox] GID: ${process.getgid?.()}`);

    const startTime = Date.now();

    return new Promise((resolve, reject) => {
      // Create sandboxed environment
      const sandboxedEnv = this.createSandboxedEnv(options.env);
      this.logger.debug(
        `[Sandbox] Environment variables: ${Object.keys(sandboxedEnv).join(', ')}`,
      );

      // Spawn process with strict isolation
      this.logger.debug(`[Sandbox] Spawning process...`);
      const child: ChildProcess = spawn(options.command, options.args, {
        cwd: options.workspacePath,
        env: sandboxedEnv,
        timeout: options.timeout,

        // Security: Run with current user permissions
        // For production: consider running as dedicated low-privilege user
        uid: process.getuid?.() || undefined,
        gid: process.getgid?.() || undefined,

        // Capture output
        stdio: [options.stdin ? 'pipe' : 'ignore', 'pipe', 'pipe'],
      });

      this.logger.debug(`[Sandbox] Process spawned with PID: ${child.pid}`);

      // Write stdin if provided
      if (options.stdin && child.stdin) {
        this.logger.debug(
          `[Sandbox] Writing ${options.stdin.length} bytes to stdin`,
        );
        child.stdin.write(options.stdin);
        child.stdin.end();
      }

      let stdout = '';
      let stderr = '';
      let killed = false;

      // Capture stdout
      child.stdout?.on('data', (data: Buffer) => {
        const chunk = data.toString();
        stdout += chunk;
        this.logger.verbose(`[Sandbox] [stdout] ${chunk}`);
      });

      // Capture stderr
      child.stderr?.on('data', (data: Buffer) => {
        const chunk = data.toString();
        stderr += chunk;
        this.logger.verbose(`[Sandbox] [stderr] ${chunk}`);
      });

      // Timeout handler
      const timeoutId = setTimeout(() => {
        killed = true;
        this.logger.warn(
          `CLI execution timeout after ${options.timeout}ms, killing process`,
        );
        this.logger.debug(`[Sandbox] Sending SIGTERM to PID ${child.pid}`);

        // Graceful termination
        child.kill('SIGTERM');

        // Force kill if still alive after 5 seconds
        setTimeout(() => {
          if (!child.killed) {
            this.logger.warn(
              'Process did not respond to SIGTERM, sending SIGKILL',
            );
            this.logger.debug(`[Sandbox] Sending SIGKILL to PID ${child.pid}`);
            child.kill('SIGKILL');
          }
        }, 5000);
      }, options.timeout);

      // Process exit handler
      child.on('close', (code) => {
        clearTimeout(timeoutId);

        const executionTime = Date.now() - startTime;
        this.logger.debug(
          `[Sandbox] Process closed with code ${code} after ${executionTime}ms`,
        );
        this.logger.debug(`[Sandbox] stdout size: ${stdout.length} bytes`);
        this.logger.debug(`[Sandbox] stderr size: ${stderr.length} bytes`);

        if (killed) {
          this.logger.error(`[Sandbox] Process was killed due to timeout`);
          reject(
            new Error(`CLI execution timed out after ${options.timeout}ms`),
          );
          return;
        }

        const result: CLIExecutionResult = {
          stdout,
          stderr,
          exitCode: code || 0,
          executionTime,
        };

        if (code === 0) {
          this.logger.log(
            `CLI execution completed successfully in ${executionTime}ms`,
          );
          this.logger.debug(`[Sandbox] Success - returning result`);
          resolve(result);
        } else {
          this.logger.error(`CLI execution failed with exit code ${code}`);
          this.logger.error(`stdout: ${stdout.substring(0, 500)}`);
          this.logger.error(`stderr: ${stderr.substring(0, 500)}`);
          this.logger.debug(`[Sandbox] Full stdout:\n${stdout}`);
          this.logger.debug(`[Sandbox] Full stderr:\n${stderr}`);

          // Include both stdout and stderr in error message
          const errorOutput = stderr || stdout || 'No error output captured';
          reject(
            new Error(
              `CLI execution failed with exit code ${code}: ${errorOutput}`,
            ),
          );
        }
      });

      // Process error handler
      child.on('error', (error) => {
        clearTimeout(timeoutId);
        this.logger.error(`CLI execution error: ${error.message}`);
        this.logger.debug(`[Sandbox] Error details: ${JSON.stringify(error)}`);
        reject(error);
      });
    });
  }

  /**
   * Creates sandboxed environment with minimal variables
   * Security: Only pass necessary env vars, not entire process.env
   *
   * @param customEnv Custom environment variables
   * @returns Sandboxed environment object
   * @private
   */
  private createSandboxedEnv(
    customEnv?: Record<string, string>,
  ): Record<string, string> {
    // Base environment with only essential variables
    const baseEnv: Record<string, string> = {
      PATH: process.env.PATH || '/usr/local/bin:/usr/bin:/bin',
      HOME: process.env.HOME || '/tmp', // Use real HOME for CLI tools that need config
      NODE_ENV: 'production',
    };

    // Whitelist of allowed custom environment variables
    const allowedKeys = [
      'ANTHROPIC_API_KEY',
      'OPENAI_API_KEY',
      'CLAUDE_API_KEY',
    ];

    const filteredCustomEnv: Record<string, string> = {};

    if (customEnv) {
      for (const key of allowedKeys) {
        if (customEnv[key]) {
          filteredCustomEnv[key] = customEnv[key];
        }
      }
    }

    return { ...baseEnv, ...filteredCustomEnv };
  }
}
