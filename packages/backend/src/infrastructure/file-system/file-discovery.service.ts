import { Injectable, Logger } from '@nestjs/common';
import * as path from 'path';
import { glob } from 'glob';

export interface DiscoveredFile {
  filePath: string; // Relative to repo root
  absolutePath: string;
  hasTest: boolean;
  testPath?: string;
}

/**
 * File Discovery Service
 * Discovers TypeScript files in a cloned repository
 * Uses glob patterns for efficient file system traversal
 */
@Injectable()
export class FileDiscoveryService {
  private readonly logger = new Logger(FileDiscoveryService.name);

  /**
   * Discovers all TypeScript source files in a repository
   * Uses glob patterns for fast discovery
   *
   * @param repoPath Absolute path to cloned repository
   * @returns Array of discovered files with test status
   */
  async discoverTypeScriptFiles(repoPath: string): Promise<DiscoveredFile[]> {
    this.logger.log(`Discovering TypeScript files in ${repoPath}`);

    // Use glob to find all .ts files, excluding common directories
    const tsFiles = await glob('**/*.ts', {
      cwd: repoPath,
      absolute: false,
      ignore: [
        'node_modules/**',
        'dist/**',
        'build/**',
        'coverage/**',
        '**/*.test.ts',
        '**/*.spec.ts',
        '**/*.d.ts',
        '.git/**',
      ],
    });

    this.logger.log(`Found ${tsFiles.length} TypeScript source files`);

    // Check for test files
    const discovered = await Promise.all(
      tsFiles.map(async (relativeFilePath) => {
        const absolutePath = path.join(repoPath, relativeFilePath);

        // Try multiple common test file patterns
        const { hasTest, testPath } = await this.findTestFile(
          repoPath,
          relativeFilePath,
        );

        return {
          filePath: relativeFilePath,
          absolutePath,
          hasTest,
          testPath,
        };
      }),
    );

    return discovered;
  }

  /**
   * Finds test file for a source file using glob pattern matching
   *
   * Searches for any file matching the base filename with .test.ts or .spec.ts suffix
   * Example: src/services/user.service.ts -> finds any of:
   *   - src/services/user.service.test.ts
   *   - src/services/user.service.spec.ts
   *   - src/services/__tests__/user.service.test.ts
   *   - test/services/user.service.test.ts
   *   - etc.
   *
   * @param repoPath Absolute path to repository
   * @param sourceFilePath Relative path to source file
   * @returns Object with hasTest flag and testPath if found
   */
  private async findTestFile(
    repoPath: string,
    sourceFilePath: string,
  ): Promise<{ hasTest: boolean; testPath?: string }> {
    const fileName = path.basename(sourceFilePath, '.ts');

    // Search for any test file matching the filename
    // Pattern: **/filename.{test,spec}.ts
    const pattern = `**/${fileName}.{test,spec}.ts`;

    const testFiles = await glob(pattern, {
      cwd: repoPath,
      absolute: false,
      ignore: ['node_modules/**'],
      nocase: true,
    });

    if (testFiles.length > 0) {
      // Found at least one test file
      return { hasTest: true, testPath: testFiles[0] };
    }

    // No test file found
    return { hasTest: false };
  }
}
