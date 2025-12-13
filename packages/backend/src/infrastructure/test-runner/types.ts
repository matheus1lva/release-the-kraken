/**
 * Test Runner Types
 */

export interface TestRunnerOptions {
  timeout: number; // Total timeout in ms (default: 600000 = 10min)
  maxMemory: number; // Max memory in MB (default: 512)
  noNetwork: boolean; // Disable network access (default: true)
}

export interface TestRunnerResult {
  success: boolean;
  files?: ParsedCoverage[];
  reason?: FailureReason;
  error?: string;
}

export interface ParsedCoverage {
  filePath: string;
  coveragePercentage: number;
  totalStatements: number;
  coveredStatements: number;
  uncoveredLines: number[];
}

export enum FailureReason {
  NO_PACKAGE_JSON = 'no_package_json',
  NO_TEST_SCRIPT = 'no_test_script',
  NOT_TYPESCRIPT_PROJECT = 'not_typescript_project',
  INSTALL_FAILED = 'install_failed',
  TEST_FAILED = 'test_failed',
  TIMEOUT = 'timeout',
  OUT_OF_MEMORY = 'out_of_memory',
  NO_COVERAGE_GENERATED = 'no_coverage_generated',
  COVERAGE_PARSE_ERROR = 'coverage_parse_error',
  UNKNOWN = 'unknown',
}

export interface ProcessConfig {
  command: string;
  cwd: string;
  timeout: number;
  maxMemory: number;
  noNetwork?: boolean;
}

export type PackageManager = 'npm' | 'pnpm' | 'yarn' | 'bun';
