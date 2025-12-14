/**
 * CoveragePercentage Value Object
 *
 * Encapsulates coverage percentage validation and business logic.
 * Immutable value object - value cannot change after creation.
 *
 * DDD Value Object characteristics:
 * - Immutable
 * - No identity (compared by value)
 * - Self-validating
 * - Encapsulates domain logic
 */
export class CoveragePercentage {
  private readonly value: number;

  /**
   * Default threshold for "needs improvement"
   */
  static readonly DEFAULT_THRESHOLD = 80;

  /**
   * Coverage status thresholds
   */
  static readonly THRESHOLDS = {
    GOOD: 80,
    MEDIUM: 48, // 60% of 80
    LOW: 0,
  } as const;

  private constructor(value: number) {
    this.value = value;
  }

  /**
   * Creates a CoveragePercentage from a number
   * @param value Coverage value (0-100)
   * @returns CoveragePercentage instance
   * @throws Error if value is invalid
   */
  static create(value: number): CoveragePercentage {
    if (!CoveragePercentage.isValid(value)) {
      throw new Error(
        `Coverage percentage must be between 0 and 100, got: ${value}`,
      );
    }
    return new CoveragePercentage(value);
  }

  /**
   * Creates a CoveragePercentage from covered/total values
   * @param covered Number of covered statements
   * @param total Total number of statements
   * @returns CoveragePercentage instance
   */
  static fromStatements(covered: number, total: number): CoveragePercentage {
    if (total === 0) {
      return new CoveragePercentage(100); // No statements = 100% covered
    }
    const percentage = (covered / total) * 100;
    return new CoveragePercentage(Math.round(percentage * 100) / 100);
  }

  /**
   * Validates if a value is a valid coverage percentage
   */
  static isValid(value: number): boolean {
    return typeof value === 'number' && value >= 0 && value <= 100;
  }

  /**
   * Gets the numeric value
   */
  getValue(): number {
    return this.value;
  }

  /**
   * Checks if coverage needs improvement (below threshold)
   */
  needsImprovement(
    threshold: number = CoveragePercentage.DEFAULT_THRESHOLD,
  ): boolean {
    return this.value < threshold;
  }

  /**
   * Gets the gap to reach the threshold
   */
  getGapToThreshold(
    threshold: number = CoveragePercentage.DEFAULT_THRESHOLD,
  ): number {
    if (this.value >= threshold) {
      return 0;
    }
    return threshold - this.value;
  }

  /**
   * Gets the coverage status category
   */
  getStatus(
    threshold: number = CoveragePercentage.DEFAULT_THRESHOLD,
  ): 'GOOD' | 'MEDIUM' | 'LOW' {
    if (this.value >= threshold) {
      return 'GOOD';
    }
    if (this.value >= threshold * 0.6) {
      return 'MEDIUM';
    }
    return 'LOW';
  }

  /**
   * Formats the percentage for display
   */
  format(decimals: number = 2): string {
    return `${this.value.toFixed(decimals)}%`;
  }

  /**
   * Value equality comparison
   */
  equals(other: CoveragePercentage): boolean {
    return this.value === other.value;
  }

  /**
   * String representation
   */
  toString(): string {
    return this.format();
  }
}
