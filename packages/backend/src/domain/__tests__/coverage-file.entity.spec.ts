import { CoverageFile } from '../entities/coverage-file.entity';

describe('CoverageFile Entity', () => {
  describe('constructor', () => {
    it('should create a coverage file with all properties', () => {
      const file = new CoverageFile(
        'file-123',
        'src/calculator.ts',
        75.5,
        [10, 15, 20],
        'repo-123',
        100,
        75,
      );

      expect(file.id).toBe('file-123');
      expect(file.filePath).toBe('src/calculator.ts');
      expect(file.coveragePercentage).toBe(75.5);
      expect(file.uncoveredLines).toEqual([10, 15, 20]);
      expect(file.repositoryId).toBe('repo-123');
      expect(file.totalLines).toBe(100);
      expect(file.coveredLines).toBe(75);
    });

    it('should use default values for optional properties', () => {
      const file = new CoverageFile(
        'file-123',
        'src/calculator.ts',
        75.5,
        [],
        'repo-123',
      );

      expect(file.totalLines).toBe(0);
      expect(file.coveredLines).toBe(0);
    });

    it('should throw error for coverage below 0', () => {
      expect(
        () => new CoverageFile('file-123', 'src/file.ts', -5, [], 'repo-123'),
      ).toThrow('Coverage percentage must be between 0 and 100');
    });

    it('should throw error for coverage above 100', () => {
      expect(
        () => new CoverageFile('file-123', 'src/file.ts', 105, [], 'repo-123'),
      ).toThrow('Coverage percentage must be between 0 and 100');
    });

    it('should accept 0% coverage', () => {
      const file = new CoverageFile(
        'file-123',
        'src/file.ts',
        0,
        [],
        'repo-123',
      );
      expect(file.coveragePercentage).toBe(0);
    });

    it('should accept 100% coverage', () => {
      const file = new CoverageFile(
        'file-123',
        'src/file.ts',
        100,
        [],
        'repo-123',
      );
      expect(file.coveragePercentage).toBe(100);
    });
  });

  describe('needsImprovement', () => {
    it('should return true when coverage is below default threshold (80%)', () => {
      const file = new CoverageFile(
        'file-123',
        'src/file.ts',
        70,
        [],
        'repo-123',
      );

      expect(file.needsImprovement()).toBe(true);
    });

    it('should return false when coverage is at threshold', () => {
      const file = new CoverageFile(
        'file-123',
        'src/file.ts',
        80,
        [],
        'repo-123',
      );

      expect(file.needsImprovement()).toBe(false);
    });

    it('should return false when coverage is above threshold', () => {
      const file = new CoverageFile(
        'file-123',
        'src/file.ts',
        90,
        [],
        'repo-123',
      );

      expect(file.needsImprovement()).toBe(false);
    });

    it('should use custom threshold when provided', () => {
      const file = new CoverageFile(
        'file-123',
        'src/file.ts',
        85,
        [],
        'repo-123',
      );

      expect(file.needsImprovement(90)).toBe(true);
      expect(file.needsImprovement(80)).toBe(false);
    });
  });

  describe('getCoverageGap', () => {
    it('should return gap to threshold', () => {
      const file = new CoverageFile(
        'file-123',
        'src/file.ts',
        60,
        [],
        'repo-123',
      );

      expect(file.getCoverageGap()).toBe(20);
    });

    it('should return 0 when at or above threshold', () => {
      const file = new CoverageFile(
        'file-123',
        'src/file.ts',
        85,
        [],
        'repo-123',
      );

      expect(file.getCoverageGap()).toBe(0);
    });

    it('should use custom threshold when provided', () => {
      const file = new CoverageFile(
        'file-123',
        'src/file.ts',
        70,
        [],
        'repo-123',
      );

      expect(file.getCoverageGap(90)).toBe(20);
      expect(file.getCoverageGap(60)).toBe(0);
    });
  });

  describe('getCoverageStatus', () => {
    it('should return GOOD for coverage >= 80%', () => {
      const file = new CoverageFile(
        'file-123',
        'src/file.ts',
        85,
        [],
        'repo-123',
      );

      expect(file.getCoverageStatus()).toBe('GOOD');
    });

    it('should return GOOD for exactly 80%', () => {
      const file = new CoverageFile(
        'file-123',
        'src/file.ts',
        80,
        [],
        'repo-123',
      );

      expect(file.getCoverageStatus()).toBe('GOOD');
    });

    it('should return MEDIUM for coverage >= 48% but < 80%', () => {
      const file = new CoverageFile(
        'file-123',
        'src/file.ts',
        60,
        [],
        'repo-123',
      );

      expect(file.getCoverageStatus()).toBe('MEDIUM');
    });

    it('should return LOW for coverage < 48%', () => {
      const file = new CoverageFile(
        'file-123',
        'src/file.ts',
        30,
        [],
        'repo-123',
      );

      expect(file.getCoverageStatus()).toBe('LOW');
    });

    it('should adjust thresholds based on custom threshold', () => {
      const file = new CoverageFile(
        'file-123',
        'src/file.ts',
        50,
        [],
        'repo-123',
      );

      // With 100% threshold, 60% of 100 = 60
      // 50% is below 60%, so should be LOW
      expect(file.getCoverageStatus(100)).toBe('LOW');
    });
  });

  describe('isTypeScriptFile', () => {
    it('should return true for .ts files', () => {
      const file = new CoverageFile(
        'file-123',
        'src/calculator.ts',
        80,
        [],
        'repo-123',
      );

      expect(file.isTypeScriptFile()).toBe(true);
    });

    it('should return false for .test.ts files', () => {
      const file = new CoverageFile(
        'file-123',
        'src/calculator.test.ts',
        80,
        [],
        'repo-123',
      );

      expect(file.isTypeScriptFile()).toBe(false);
    });

    it('should return false for non-TypeScript files', () => {
      const file = new CoverageFile(
        'file-123',
        'src/styles.css',
        80,
        [],
        'repo-123',
      );

      expect(file.isTypeScriptFile()).toBe(false);
    });

    it('should return true for deeply nested .ts files', () => {
      const file = new CoverageFile(
        'file-123',
        'src/components/ui/Button.ts',
        80,
        [],
        'repo-123',
      );

      expect(file.isTypeScriptFile()).toBe(true);
    });
  });
});
