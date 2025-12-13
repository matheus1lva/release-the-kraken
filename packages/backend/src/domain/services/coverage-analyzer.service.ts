import { CoverageFile } from '../entities/coverage-file.entity';

/**
 * Domain Service for analyzing coverage data
 * Pure business logic - no framework dependencies
 */
export class CoverageAnalyzerDomainService {
  /**
   * Identifies files that need test coverage improvement
   * @param files All coverage files
   * @param threshold Coverage threshold (default 80%)
   * @returns Files below threshold, sorted by priority
   */
  identifyFilesNeedingImprovement(
    files: CoverageFile[],
    threshold: number = 80,
  ): CoverageFile[] {
    return files
      .filter((file) => file.needsImprovement(threshold))
      .sort((a, b) => this.calculatePriority(a) - this.calculatePriority(b));
  }

  /**
   * Calculates improvement priority for a file
   * Lower score = higher priority (worse coverage + more lines = more urgent)
   * @param file Coverage file to analyze
   * @returns Priority score
   */
  calculatePriority(file: CoverageFile): number {
    // Files with lower coverage and more lines get higher priority (lower score)
    const coverageWeight = file.coveragePercentage;
    const lineWeight = file.totalLines > 0 ? 100 / file.totalLines : 100;
    return coverageWeight + lineWeight;
  }

  /**
   * Calculates the coverage gap for a file
   * @param file Coverage file
   * @param threshold Target threshold
   * @returns Percentage points needed to reach threshold
   */
  calculateCoverageGap(file: CoverageFile, threshold: number = 80): number {
    return file.getCoverageGap(threshold);
  }

  /**
   * Groups files by coverage status
   * @param files All coverage files
   * @param threshold Coverage threshold
   * @returns Files grouped by status
   */
  groupByStatus(
    files: CoverageFile[],
    threshold: number = 80,
  ): {
    good: CoverageFile[];
    medium: CoverageFile[];
    low: CoverageFile[];
  } {
    const good: CoverageFile[] = [];
    const medium: CoverageFile[] = [];
    const low: CoverageFile[] = [];

    for (const file of files) {
      const status = file.getCoverageStatus(threshold);
      if (status === 'GOOD') {
        good.push(file);
      } else if (status === 'MEDIUM') {
        medium.push(file);
      } else {
        low.push(file);
      }
    }

    return { good, medium, low };
  }

  /**
   * Filters only TypeScript source files (excludes test files)
   * @param files All files
   * @returns Only TypeScript source files
   */
  filterTypeScriptFiles(files: CoverageFile[]): CoverageFile[] {
    return files.filter((file) => file.isTypeScriptFile());
  }
}
