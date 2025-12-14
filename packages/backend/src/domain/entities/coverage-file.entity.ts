/**
 * CoverageFile domain entity
 * Represents a TypeScript file with its test coverage information
 */
export class CoverageFile {
  constructor(
    public id: string,
    public filePath: string,
    public coveragePercentage: number,
    public uncoveredLines: number[],
    public repositoryId: string,
    public totalLines: number = 0,
    public coveredLines: number = 0,
  ) {
    this.validateCoverage();
  }

  /**
   * Validates coverage percentage is within valid range
   */
  private validateCoverage(): void {
    if (this.coveragePercentage < 0 || this.coveragePercentage > 100) {
      throw new Error('Coverage percentage must be between 0 and 100');
    }
  }

  /**
   * Determines if the file needs test coverage improvement
   */
  needsImprovement(threshold: number = 80): boolean {
    return this.coveragePercentage < threshold;
  }

  /**
   * Calculates how much coverage is missing to reach the threshold
   */
  getCoverageGap(threshold: number = 80): number {
    if (!this.needsImprovement(threshold)) {
      return 0;
    }
    return threshold - this.coveragePercentage;
  }

  /**
   * Gets a human-readable coverage status
   */
  getCoverageStatus(threshold: number = 80): string {
    if (this.coveragePercentage >= threshold) {
      return 'GOOD';
    } else if (this.coveragePercentage >= threshold * 0.6) {
      return 'MEDIUM';
    } else {
      return 'LOW';
    }
  }

  /**
   * Checks if this is a TypeScript source file (not a test file)
   */
  isTypeScriptFile(): boolean {
    return (
      this.filePath.endsWith('.ts') &&
      !this.filePath.endsWith('.test.ts') &&
      !this.filePath.endsWith('.spec.ts')
    );
  }
}
