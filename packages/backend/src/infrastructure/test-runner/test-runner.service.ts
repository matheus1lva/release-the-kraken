import { Injectable, Logger } from '@nestjs/common';
import { promises as fs } from 'fs';
import * as path from 'path';
import { PackageManagerDetector } from './package-manager.detector';
import { TestCommandBuilder } from './test-command.builder';
import { ProcessRunner } from './process-runner';
import {
  TestRunnerOptions,
  TestRunnerResult,
  FailureReason,
  ParsedCoverage,
  PackageManager,
} from './types';

/**
 * Test Runner Service
 *
 * Orchestrates running tests with c8 coverage in cloned repositories
 *
 * SECURITY: Runs untrusted code with isolation:
 * - Subprocess execution with timeouts
 * - Memory limits
 * - User isolation (Unix)
 * - Minimal environment variables
 *
 * WORKFLOW:
 * 1. Detect package manager
 * 2. Install dependencies (isolated)
 * 3. Build and run c8 test command (isolated)
 * 4. Parse coverage-final.json
 * 5. Filter to TypeScript files only
 * 6. Return results or error
 */
@Injectable()
export class TestRunnerService {
  private readonly logger = new Logger(TestRunnerService.name);

  constructor(
    private readonly packageManagerDetector: PackageManagerDetector,
    private readonly testCommandBuilder: TestCommandBuilder,
    private readonly processRunner: ProcessRunner,
  ) {}

  /**
   * Runs tests with coverage and returns parsed results
   *
   * @param repoPath Absolute path to cloned repository
   * @param options Timeout and resource limits
   * @returns Coverage data or error
   */
  async runTestsWithCoverage(
    repoPath: string,
    options: Partial<TestRunnerOptions> = {},
  ): Promise<TestRunnerResult> {
    const config: TestRunnerOptions = {
      timeout: options.timeout ?? 600000, // 10 minutes default
      maxMemory: options.maxMemory ?? 512, // 512MB default
      noNetwork: options.noNetwork ?? true,
    };

    try {
      this.logger.log(`Starting test execution for ${repoPath}`);
      this.logger.log(
        `Timeout: ${config.timeout}ms, Memory: ${config.maxMemory}MB`,
      );

      // 1. Detect package manager
      const packageManager = await this.packageManagerDetector.detect(repoPath);

      // 2. Install dependencies
      await this.installDependencies(repoPath, packageManager, config);

      // 3. Build test command
      const testCommand = await this.testCommandBuilder.build(
        repoPath,
        packageManager,
      );

      // 4. Run tests with c8
      await this.runTests(repoPath, testCommand, config);

      // 5. Parse coverage
      const coverage = await this.parseCoverage(repoPath);

      // 6. Filter to TypeScript only
      const tsCoverage = this.filterTypeScriptOnly(coverage);

      if (tsCoverage.length === 0) {
        return {
          success: false,
          reason: FailureReason.NO_COVERAGE_GENERATED,
          error: 'No TypeScript files found in coverage report',
        };
      }

      this.logger.log(
        `Successfully generated coverage for ${tsCoverage.length} TypeScript files`,
      );

      return {
        success: true,
        files: tsCoverage,
      };
    } catch (error) {
      return this.handleError(error);
    }
  }

  /**
   * Installs dependencies with isolation
   */
  private async installDependencies(
    repoPath: string,
    packageManager: PackageManager,
    config: TestRunnerOptions,
  ): Promise<void> {
    this.logger.log(`Installing dependencies with ${packageManager}...`);

    // Security: Use --ignore-scripts to prevent malicious package scripts from running
    // This prevents postinstall scripts that could execute arbitrary code
    const installCommand =
      packageManager === 'yarn'
        ? `${packageManager} install --ignore-scripts`
        : `${packageManager} install --ignore-scripts`;

    try {
      await this.processRunner.run({
        command: installCommand,
        cwd: repoPath,
        timeout: Math.min(config.timeout / 2, 300000), // Max 5min for install
        maxMemory: config.maxMemory,
      });

      this.logger.log('Dependencies installed successfully (with --ignore-scripts for security)');
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      if (errorMsg.includes('timed out')) {
        throw new Error(FailureReason.TIMEOUT);
      }
      throw new Error(`${FailureReason.INSTALL_FAILED}: ${errorMsg}`);
    }
  }

  /**
   * Runs tests with c8 coverage
   */
  private async runTests(
    repoPath: string,
    testCommand: string,
    config: TestRunnerOptions,
  ): Promise<void> {
    this.logger.log('Running tests with c8 coverage...');

    try {
      await this.processRunner.run({
        command: testCommand,
        cwd: repoPath,
        timeout: config.timeout,
        maxMemory: config.maxMemory,
      });

      this.logger.log('Tests completed successfully');
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      if (errorMsg.includes('timed out')) {
        throw new Error(FailureReason.TIMEOUT);
      }
      if (
        errorMsg.includes('max-old-space-size') ||
        errorMsg.includes('heap')
      ) {
        throw new Error(FailureReason.OUT_OF_MEMORY);
      }
      throw new Error(`${FailureReason.TEST_FAILED}: ${errorMsg}`);
    }
  }

  /**
   * Parses coverage-final.json generated by c8
   */
  private async parseCoverage(repoPath: string): Promise<ParsedCoverage[]> {
    const coveragePath = path.join(repoPath, 'coverage/coverage-final.json');

    try {
      const coverageContent = await fs.readFile(coveragePath, 'utf-8');
      const coverageJson = JSON.parse(coverageContent) as Record<string, any>;

      this.logger.log('Parsing coverage report...');

      const parsed: ParsedCoverage[] = [];

      for (const [absoluteFilePath, data] of Object.entries(coverageJson)) {
        // Convert absolute path to relative
        // Handle macOS /private/tmp -> /tmp symlink resolution
        let cleanPath = absoluteFilePath;
        if (cleanPath.startsWith('/private')) {
          cleanPath = cleanPath.replace(/^\/private/, '');
        }

        const relativePath = cleanPath
          .replace(repoPath + '/', '')
          .replace(repoPath + '\\', '');

        const coverage = this.calculateCoverage(data);
        parsed.push({
          filePath: relativePath,
          ...coverage,
        });
      }

      this.logger.log(`Parsed coverage for ${parsed.length} files`);
      return parsed;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      throw new Error(`${FailureReason.COVERAGE_PARSE_ERROR}: ${errorMsg}`);
    }
  }

  /**
   * Calculates coverage percentage from c8/Istanbul data
   */
  private calculateCoverage(data: unknown): {
    coveragePercentage: number;
    totalStatements: number;
    coveredStatements: number;
    uncoveredLines: number[];
  } {
    // Type guard for coverage data structure
    const coverageData = data as {
      s?: Record<string, number>;
      statementMap?: Record<
        string,
        { start?: { line?: number }; end?: { line?: number } }
      >;
    };

    const statements = coverageData.s || {};
    const statementMap = coverageData.statementMap || {};

    const total = Object.keys(statements).length;
    const covered = Object.values(statements).filter(
      (count) => count > 0,
    ).length;

    const coveragePercentage = total > 0 ? (covered / total) * 100 : 0;

    // Find uncovered line numbers
    const uncoveredLines: number[] = [];
    for (const [stmtId, count] of Object.entries(statements)) {
      if (count === 0 && statementMap[stmtId]) {
        const location = statementMap[stmtId]?.start;
        if (location && typeof location.line === 'number') {
          uncoveredLines.push(location.line);
        }
      }
    }

    return {
      coveragePercentage,
      totalStatements: total,
      coveredStatements: covered,
      uncoveredLines: [...new Set(uncoveredLines)].sort((a, b) => a - b),
    };
  }

  /**
   * Filters coverage to TypeScript files only
   */
  private filterTypeScriptOnly(coverage: ParsedCoverage[]): ParsedCoverage[] {
    return coverage.filter((file) => {
      // Must be .ts file
      if (!file.filePath.endsWith('.ts')) {
        return false;
      }

      // Exclude test files
      if (
        file.filePath.includes('.test.') ||
        file.filePath.includes('.spec.')
      ) {
        return false;
      }

      // Exclude type definitions
      if (file.filePath.endsWith('.d.ts')) {
        return false;
      }

      // Exclude common non-source directories
      const excludePaths = [
        'node_modules/',
        'dist/',
        'build/',
        'coverage/',
        '.next/',
        'out/',
      ];

      if (excludePaths.some((path) => file.filePath.includes(path))) {
        return false;
      }

      return true;
    });
  }

  /**
   * Categorizes and formats errors for user-friendly messages
   */
  private handleError(error: any): TestRunnerResult {
    const errorMsg = error instanceof Error ? error.message : String(error);

    // Match known failure reasons
    for (const reason of Object.values(FailureReason)) {
      if (errorMsg.includes(reason)) {
        return {
          success: false,
          reason: reason as FailureReason,
          error: errorMsg,
        };
      }
    }

    // Unknown error
    return {
      success: false,
      reason: FailureReason.UNKNOWN,
      error: errorMsg,
    };
  }
}
