import { Injectable, Logger } from '@nestjs/common';
import { promises as fs } from 'fs';
import * as path from 'path';
import { PackageManager } from './types';

/**
 * Package Manager Detector
 * Detects which package manager a repository uses
 */
@Injectable()
export class PackageManagerDetector {
  private readonly logger = new Logger(PackageManagerDetector.name);

  /**
   * Detects package manager by checking for lock files
   */
  async detect(repoPath: string): Promise<PackageManager> {
    // Check for lock files in order of preference
    if (await this.fileExists(path.join(repoPath, 'pnpm-lock.yaml'))) {
      this.logger.log('Detected pnpm (pnpm-lock.yaml)');
      return 'pnpm';
    }

    if (await this.fileExists(path.join(repoPath, 'yarn.lock'))) {
      this.logger.log('Detected yarn (yarn.lock)');
      return 'yarn';
    }

    if (await this.fileExists(path.join(repoPath, 'bun.lockb'))) {
      this.logger.log('Detected bun (bun.lockb)');
      return 'bun';
    }

    if (await this.fileExists(path.join(repoPath, 'package-lock.json'))) {
      this.logger.log('Detected npm (package-lock.json)');
      return 'npm';
    }

    // Default to npm
    this.logger.log('No lock file found, defaulting to npm');
    return 'npm';
  }

  private async fileExists(filePath: string): Promise<boolean> {
    try {
      await fs.access(filePath);
      return true;
    } catch {
      return false;
    }
  }
}
