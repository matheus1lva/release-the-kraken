import { CoveragePercentage } from '../value-objects/coverage-percentage.vo';

describe('CoveragePercentage Value Object', () => {
  describe('create', () => {
    it('should create a valid coverage percentage', () => {
      const coverage = CoveragePercentage.create(75.5);

      expect(coverage.getValue()).toBe(75.5);
    });

    it('should accept 0%', () => {
      const coverage = CoveragePercentage.create(0);

      expect(coverage.getValue()).toBe(0);
    });

    it('should accept 100%', () => {
      const coverage = CoveragePercentage.create(100);

      expect(coverage.getValue()).toBe(100);
    });

    it('should throw error for negative value', () => {
      expect(() => CoveragePercentage.create(-5)).toThrow(
        'Coverage percentage must be between 0 and 100',
      );
    });

    it('should throw error for value above 100', () => {
      expect(() => CoveragePercentage.create(105)).toThrow(
        'Coverage percentage must be between 0 and 100',
      );
    });
  });

  describe('fromStatements', () => {
    it('should calculate percentage from covered/total', () => {
      const coverage = CoveragePercentage.fromStatements(75, 100);

      expect(coverage.getValue()).toBe(75);
    });

    it('should return 100% when total is 0', () => {
      const coverage = CoveragePercentage.fromStatements(0, 0);

      expect(coverage.getValue()).toBe(100);
    });

    it('should round to 2 decimal places', () => {
      const coverage = CoveragePercentage.fromStatements(1, 3);

      expect(coverage.getValue()).toBe(33.33);
    });
  });

  describe('isValid', () => {
    it('should return true for valid values', () => {
      expect(CoveragePercentage.isValid(0)).toBe(true);
      expect(CoveragePercentage.isValid(50)).toBe(true);
      expect(CoveragePercentage.isValid(100)).toBe(true);
    });

    it('should return false for invalid values', () => {
      expect(CoveragePercentage.isValid(-1)).toBe(false);
      expect(CoveragePercentage.isValid(101)).toBe(false);
      expect(CoveragePercentage.isValid(NaN)).toBe(false);
    });
  });

  describe('needsImprovement', () => {
    it('should return true when below default threshold', () => {
      const coverage = CoveragePercentage.create(70);

      expect(coverage.needsImprovement()).toBe(true);
    });

    it('should return false when at or above threshold', () => {
      const coverage = CoveragePercentage.create(80);

      expect(coverage.needsImprovement()).toBe(false);
    });

    it('should use custom threshold', () => {
      const coverage = CoveragePercentage.create(85);

      expect(coverage.needsImprovement(90)).toBe(true);
      expect(coverage.needsImprovement(80)).toBe(false);
    });
  });

  describe('getGapToThreshold', () => {
    it('should return gap to threshold', () => {
      const coverage = CoveragePercentage.create(60);

      expect(coverage.getGapToThreshold()).toBe(20);
    });

    it('should return 0 when at or above threshold', () => {
      const coverage = CoveragePercentage.create(85);

      expect(coverage.getGapToThreshold()).toBe(0);
    });
  });

  describe('getStatus', () => {
    it('should return GOOD for coverage >= 80%', () => {
      const coverage = CoveragePercentage.create(85);

      expect(coverage.getStatus()).toBe('GOOD');
    });

    it('should return MEDIUM for coverage >= 48% but < 80%', () => {
      const coverage = CoveragePercentage.create(60);

      expect(coverage.getStatus()).toBe('MEDIUM');
    });

    it('should return LOW for coverage < 48%', () => {
      const coverage = CoveragePercentage.create(30);

      expect(coverage.getStatus()).toBe('LOW');
    });
  });

  describe('format', () => {
    it('should format with default 2 decimal places', () => {
      const coverage = CoveragePercentage.create(75.567);

      expect(coverage.format()).toBe('75.57%');
    });

    it('should format with custom decimal places', () => {
      const coverage = CoveragePercentage.create(75.567);

      expect(coverage.format(0)).toBe('76%');
      expect(coverage.format(1)).toBe('75.6%');
    });
  });

  describe('equals', () => {
    it('should return true for same value', () => {
      const a = CoveragePercentage.create(75);
      const b = CoveragePercentage.create(75);

      expect(a.equals(b)).toBe(true);
    });

    it('should return false for different values', () => {
      const a = CoveragePercentage.create(75);
      const b = CoveragePercentage.create(80);

      expect(a.equals(b)).toBe(false);
    });
  });

  describe('toString', () => {
    it('should return formatted string', () => {
      const coverage = CoveragePercentage.create(75.5);

      expect(coverage.toString()).toBe('75.50%');
    });
  });
});
