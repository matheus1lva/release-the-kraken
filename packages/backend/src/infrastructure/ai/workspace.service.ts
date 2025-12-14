import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as fs from 'fs/promises';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { RamdiskService } from '../ramdisk/ramdisk.service';

/**
 * Workspace Service (Infrastructure Layer)
 * Manages temporary isolated workspaces for AI CLI execution
 *
 * Security features:
 * - Isolated directories per workspace (on RAM disk for performance)
 * - Automatic cleanup on startup
 * - Guaranteed cleanup after use
 * - Prevents directory traversal
 */
@Injectable()
export class WorkspaceService implements OnModuleInit {
  private readonly logger = new Logger(WorkspaceService.name);
  private baseDir: string; // Will be set in constructor

  constructor(private readonly ramdisk: RamdiskService) {
    // Use ramdisk if available, otherwise use project temp directory
    this.baseDir = path.join(this.ramdisk.getTempDir(), 'kraken-workspaces');
  }

  /**
   * Initialize workspace service
   * Ensures base directory exists and cleans up old workspaces
   */
  async onModuleInit() {
    this.logger.log('Initializing workspace service');

    // Ensure base directory exists
    await fs.mkdir(this.baseDir, { recursive: true });

    // Cleanup any leftover workspaces from previous runs
    await this.cleanupAll();

    this.logger.log(`Workspace base directory: ${this.baseDir}`);
    if (this.ramdisk.isEnabled()) {
      this.logger.log(
        '✅ Using RAM disk for AI workspaces (maximum performance)',
      );
    }
  }

  /**
   * Creates a new isolated workspace
   *
   * @returns Workspace ID (UUID)
   */
  async create(): Promise<string> {
    const workspaceId = uuidv4();
    const workspacePath = this.getPath(workspaceId);

    await fs.mkdir(workspacePath, { recursive: true });

    // Create .claude directory for Claude CLI configuration
    await this.setupClaudeConfig(workspaceId);

    this.logger.log(`Created workspace: ${workspaceId}`);
    return workspaceId;
  }

  /**
   * Sets up Claude CLI configuration in workspace
   * Creates .claude/settings.json with apiKeyHelper and .env file
   *
   * @param workspaceId Workspace ID
   * @private
   */
  private async setupClaudeConfig(workspaceId: string): Promise<void> {
    const workspacePath = this.getPath(workspaceId);
    const claudeDir = path.join(workspacePath, '.claude');

    // Create .claude directory
    await fs.mkdir(claudeDir, { recursive: true });

    // Create .env file in workspace with ANTHROPIC_API_KEY
    const apiKey = process.env.ANTHROPIC_API_KEY || '';
    if (!apiKey) {
      throw new Error('ANTHROPIC_API_KEY environment variable not found');
    }

    await fs.writeFile(
      path.join(workspacePath, '.env'),
      `ANTHROPIC_API_KEY=${apiKey}\n`,
      'utf-8',
    );

    // Create settings.json with apiKeyHelper that reads from local .env
    const settings = {
      apiKeyHelper: 'source .env && echo $ANTHROPIC_API_KEY',
    };

    const settingsPath = path.join(claudeDir, 'settings.json');
    await fs.writeFile(
      settingsPath,
      JSON.stringify(settings, null, 2),
      'utf-8',
    );

    this.logger.log(`Created Claude CLI config at ${settingsPath}`);
  }

  /**
   * Writes a file to workspace
   * Ensures parent directories exist
   *
   * @param workspaceId Workspace ID
   * @param filePath Relative path within workspace
   * @param content File content
   */
  async writeFile(
    workspaceId: string,
    filePath: string,
    content: string,
  ): Promise<void> {
    const workspacePath = this.getPath(workspaceId);
    const fullPath = path.join(workspacePath, filePath);

    // Security: Ensure file is within workspace (prevent directory traversal)
    if (!fullPath.startsWith(workspacePath)) {
      throw new Error('Invalid file path: directory traversal detected');
    }

    // Ensure parent directory exists
    await fs.mkdir(path.dirname(fullPath), { recursive: true });

    // Write file
    await fs.writeFile(fullPath, content, 'utf-8');

    this.logger.debug(`Wrote file: ${filePath} to workspace ${workspaceId}`);
  }

  /**
   * Reads a file from workspace
   *
   * @param workspaceId Workspace ID
   * @param filePath Relative path within workspace
   * @returns File content
   */
  async readFile(workspaceId: string, filePath: string): Promise<string> {
    const workspacePath = this.getPath(workspaceId);
    const fullPath = path.join(workspacePath, filePath);

    // Security: Ensure file is within workspace
    if (!fullPath.startsWith(workspacePath)) {
      throw new Error('Invalid file path: directory traversal detected');
    }

    return await fs.readFile(fullPath, 'utf-8');
  }

  /**
   * Checks if a file exists in workspace
   *
   * @param workspaceId Workspace ID
   * @param filePath Relative path within workspace
   * @returns true if file exists
   */
  async fileExists(workspaceId: string, filePath: string): Promise<boolean> {
    try {
      const workspacePath = this.getPath(workspaceId);
      const fullPath = path.join(workspacePath, filePath);

      // Security check
      if (!fullPath.startsWith(workspacePath)) {
        throw new Error('Invalid file path: directory traversal detected');
      }

      await fs.access(fullPath);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Cleans up workspace
   * CRITICAL: Always call this after workspace use
   *
   * @param workspaceId Workspace ID
   */
  async cleanup(workspaceId: string): Promise<void> {
    const workspacePath = this.getPath(workspaceId);

    try {
      await fs.rm(workspacePath, { recursive: true, force: true });
      this.logger.log(`Cleaned up workspace: ${workspaceId}`);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `Failed to cleanup workspace ${workspaceId}: ${errorMessage}`,
      );
    }
  }

  /**
   * Gets absolute path to workspace directory
   *
   * @param workspaceId Workspace ID
   * @returns Absolute path to workspace
   */
  getPath(workspaceId: string): string {
    return path.join(this.baseDir, workspaceId);
  }

  /**
   * Cleans up all workspaces
   * Called on application startup
   *
   * @private
   */
  private async cleanupAll(): Promise<void> {
    try {
      const entries = await fs.readdir(this.baseDir);

      let cleaned = 0;
      for (const entry of entries) {
        const entryPath = path.join(this.baseDir, entry);
        await fs.rm(entryPath, { recursive: true, force: true });
        cleaned++;
      }

      if (cleaned > 0) {
        this.logger.log(`Cleaned up ${cleaned} old workspaces`);
      }
    } catch (error) {
      // Ignore errors if directory doesn't exist yet
      if (
        !(error instanceof Error && 'code' in error && error.code === 'ENOENT')
      ) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        this.logger.warn(`Failed to cleanup all workspaces: ${errorMessage}`);
      }
    }
  }
}
