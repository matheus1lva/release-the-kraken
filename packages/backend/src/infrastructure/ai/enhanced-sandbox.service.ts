import { Injectable, Logger } from '@nestjs/common';
import { SandboxManager } from '@anthropic-ai/sandbox-runtime';
import {
  SandboxService,
  CLIExecutionOptions,
  CLIExecutionResult,
} from './sandbox.service';
import {
  createJobSandboxConfig,
} from './srt-config';

/**
 * Enhanced Sandbox Service (Infrastructure Layer)
 * 
 * Wraps SandboxService with Anthropic Sandbox Runtime for maximum security
 * 
 * Security Features:
 * - OS-level filesystem restrictions (bubblewrap/sandbox-exec)
 * - Network filtering via proxy (allow-only pattern)
 * - Unix socket blocking (prevents Docker escape)
 * - Maximum deny list for filesystem reads
 * 
 * Sandbox is ALWAYS ENABLED for security.
 */
@Injectable()
export class EnhancedSandboxService {
  private readonly logger = new Logger(EnhancedSandboxService.name);

  constructor(
    private readonly baseSandbox: SandboxService,
  ) {
    this.logger.log('Enhanced Sandbox initialized: ALWAYS ENABLED');
  }

  /**
   * Execute CLI command with enhanced sandboxing
   * 
   * @param options CLI execution options
   * @returns CLI execution result
   */
  async executeCLI(
    options: CLIExecutionOptions,
  ): Promise<CLIExecutionResult> {

    this.logger.log(
      `Executing ${options.command} with ENHANCED sandbox`,
    );

    try {
      // Create job-specific sandbox config
      const sandboxConfig = createJobSandboxConfig(
        options.workspacePath,
      );

      this.logger.debug(
        `Sandbox config: ${JSON.stringify(
          {
            allowedDomains: sandboxConfig.network.allowedDomains?.length,
            allowWrite: sandboxConfig.filesystem.allowWrite?.length,
            denyRead: sandboxConfig.filesystem.denyRead?.length,
          },
          null,
          2,
        )}`,
      );

      // Wrap command with sandbox runtime
      this.logger.debug(`Wrapping command with SandboxManager...`);
      const sandboxedCommand = await SandboxManager.wrapWithSandbox(
        `${options.command} ${options.args.join(' ')}`,
        undefined, // binShell - use default
        sandboxConfig,
      );

      this.logger.debug(`Sandboxed command: ${sandboxedCommand}`);

      // Execute sandboxed command using base sandbox service
      // This gives us both OS-level sandboxing (srt) + process isolation (spawn)
      const result = await this.baseSandbox.executeCLI({
        ...options,
        command: 'sh', // Use shell to execute sandboxed command
        args: ['-c', sandboxedCommand],
      });

      this.logger.log(`Enhanced sandbox execution completed successfully`);

      return result;
    } catch (error) {
      this.logger.error(`Enhanced sandbox execution failed: ${error}`);
      throw error;
    }
  }

  /**
   * Execute command with custom sandbox config
   * 
   * Advanced usage: Override default sandbox config
   */
  async executeCLIWithConfig(
    options: CLIExecutionOptions,
    customConfig: any,
  ): Promise<CLIExecutionResult> {

    this.logger.log(
      `Executing ${options.command} with CUSTOM sandbox config`,
    );

    try {
      // Wrap command with custom config
      const sandboxedCommand = await SandboxManager.wrapWithSandbox(
        `${options.command} ${options.args.join(' ')}`,
        undefined, // binShell - use default
        customConfig,
      );

      // Execute
      const result = await this.baseSandbox.executeCLI({
        ...options,
        command: 'sh',
        args: ['-c', sandboxedCommand],
      });

      return result;
    } catch (error) {
      this.logger.error(`Custom sandbox execution failed: ${error}`);
      throw error;
    }
  }

  /**
   * Check if enhanced sandboxing is available on this platform
   */
  isAvailable(): boolean {
    // Check if srt command is available
    try {
      const { execSync } = require('child_process');
      execSync('which srt', { stdio: 'ignore' });
      return true;
    } catch {
      this.logger.warn(
        'srt command not found - enhanced sandboxing unavailable',
      );
      return false;
    }
  }

  /**
   * Sandbox is always enabled
   */
  isEnabled(): boolean {
    return true;
  }
}
