import { Injectable, Logger } from '@nestjs/common';
import { promises as fs } from 'fs';
import * as path from 'path';
import { PackageManager, FailureReason } from './types';

interface PackageJson {
  scripts?: {
    test?: string;
  };
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

/**
 * Test Command Builder
 * Builds the test command for running tests with coverage
 */
@Injectable()
export class TestCommandBuilder {
  private readonly logger = new Logger(TestCommandBuilder.name);

  /**
   * Builds complete c8 test command
   * Uses tsx/ts-node for TypeScript runtime compilation
   */
  async build(
    repoPath: string,
    packageManager: PackageManager,
  ): Promise<string> {
    // Check for package.json
    const packageJsonPath = path.join(repoPath, 'package.json');
    let packageJson: PackageJson;

    try {
      const content = await fs.readFile(packageJsonPath, 'utf-8');
      packageJson = JSON.parse(content) as PackageJson;
    } catch {
      throw new Error(FailureReason.NO_PACKAGE_JSON);
    }

    // Verify TypeScript project
    if (!this.isTypeScriptProject(packageJson)) {
      throw new Error(FailureReason.NOT_TYPESCRIPT_PROJECT);
    }

    // Get test command
    const testCommand = this.getTestCommand(packageJson, packageManager);
    if (!testCommand) {
      throw new Error(FailureReason.NO_TEST_SCRIPT);
    }

    // Build c8 command with TypeScript-only options
    const c8Path = require.resolve('c8/bin/c8.js');
    const c8Options = [
      '--reporter=json',
      '--reports-dir=coverage',
      '--all', // Include all source files
      '--src=src', // Common TS source directory
      '--include="**/*.ts"', // Only .ts files
      '--exclude="**/*.test.ts"',
      '--exclude="**/*.spec.ts"',
      '--exclude="**/*.d.ts"',
      '--exclude="**/node_modules/**"',
      '--exclude="**/dist/**"',
      '--exclude="**/build/**"',
      '--exclude="**/coverage/**"',
    ].join(' ');

    // Use tsx or ts-node for runtime TS compilation
    const tsRuntime = this.detectTsRuntime(packageJson);
    const finalCommand = tsRuntime
      ? `node ${c8Path} ${c8Options} ${tsRuntime} ${testCommand}`
      : `node ${c8Path} ${c8Options} ${testCommand}`;

    this.logger.log(`Built command: ${finalCommand}`);
    return finalCommand;
  }

  private isTypeScriptProject(packageJson: PackageJson): boolean {
    const deps = {
      ...packageJson.dependencies,
      ...packageJson.devDependencies,
    };

    return !!(deps['typescript'] || deps['ts']);
  }

  private getTestCommand(
    packageJson: PackageJson,
    packageManager: PackageManager,
  ): string | null {
    // Check for test script
    if (packageJson.scripts?.test) {
      return `${packageManager} test`;
    }

    // Check for common test frameworks
    const deps = {
      ...packageJson.dependencies,
      ...packageJson.devDependencies,
    };

    if (deps['jest']) {
      return `${packageManager} exec jest`;
    }

    if (deps['vitest']) {
      return `${packageManager} exec vitest run`;
    }

    if (deps['mocha']) {
      return `${packageManager} exec mocha`;
    }

    if (deps['ava']) {
      return `${packageManager} exec ava`;
    }

    return null;
  }

  private detectTsRuntime(packageJson: PackageJson): string | null {
    const deps = {
      ...packageJson.dependencies,
      ...packageJson.devDependencies,
    };

    // Prefer tsx (faster, more compatible)
    if (deps['tsx']) {
      try {
        const tsxPath = require.resolve('tsx/dist/cli.mjs');
        return `node --loader ${tsxPath}`;
      } catch {
        // Fall through to ts-node
      }
    }

    // Fall back to ts-node
    if (deps['ts-node']) {
      try {
        const tsNodePath = require.resolve('ts-node/register');
        return `node -r ${tsNodePath}`;
      } catch {
        // Fall through
      }
    }

    // No TS runtime found - tests will run transpiled JS
    this.logger.warn(
      'No tsx or ts-node found, running against transpiled JavaScript',
    );
    return null;
  }
}
