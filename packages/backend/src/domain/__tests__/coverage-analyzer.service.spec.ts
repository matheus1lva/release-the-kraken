import { CoverageAnalyzerDomainService } from '../services/coverage-analyzer.service';
import { CoverageFile } from '../entities/coverage-file.entity';

describe('CoverageAnalyzerDomainService', () => {
  let service: CoverageAnalyzerDomainService;

  beforeEach(() => {
    service = new CoverageAnalyzerDomainService();
  });

  const createFile = (
    id: string,
    path: string,
    coverage: number,
    totalLines: number = 100,
  ): CoverageFile => {
    return new CoverageFile(
      id,
      path,
      coverage,
      [],
      'repo-123',
      totalLines,
      Math.round((coverage / 100) * totalLines),
    );
  };

  describe('identifyFilesNeedingImprovement', () => {
    it('should return files below default threshold (80%)', () => {
      const files = [
        createFile('1', 'src/a.ts', 90),
        createFile('2', 'src/b.ts', 70),
        createFile('3', 'src/c.ts', 50),
        createFile('4', 'src/d.ts', 85),
      ];

      const result = service.identifyFilesNeedingImprovement(files);

      expect(result).toHaveLength(2);
      expect(result.map((f) => f.id)).toContain('2');
      expect(result.map((f) => f.id)).toContain('3');
    });

    it('should return empty array when all files are above threshold', () => {
      const files = [
        createFile('1', 'src/a.ts', 90),
        createFile('2', 'src/b.ts', 85),
        createFile('3', 'src/c.ts', 80),
      ];

      const result = service.identifyFilesNeedingImprovement(files);

      expect(result).toHaveLength(0);
    });

    it('should use custom threshold when provided', () => {
      const files = [
        createFile('1', 'src/a.ts', 95),
        createFile('2', 'src/b.ts', 85),
        createFile('3', 'src/c.ts', 80),
      ];

      const result = service.identifyFilesNeedingImprovement(files, 90);

      expect(result).toHaveLength(2);
      expect(result.map((f) => f.id)).toContain('2');
      expect(result.map((f) => f.id)).toContain('3');
    });

    it('should sort by priority (lower coverage + more lines = higher priority)', () => {
      const files = [
        createFile('1', 'src/small-high.ts', 70, 50), // Higher coverage, fewer lines
        createFile('2', 'src/large-low.ts', 30, 200), // Lower coverage, more lines
        createFile('3', 'src/medium.ts', 50, 100), // Medium
      ];

      const result = service.identifyFilesNeedingImprovement(files);

      // Lower coverage + more lines should come first
      expect(result[0].id).toBe('2'); // 30% coverage, 200 lines
      expect(result[1].id).toBe('3'); // 50% coverage, 100 lines
      expect(result[2].id).toBe('1'); // 70% coverage, 50 lines
    });
  });

  describe('calculatePriority', () => {
    it('should return lower score for lower coverage', () => {
      const lowCoverage = createFile('1', 'src/low.ts', 20, 100);
      const highCoverage = createFile('2', 'src/high.ts', 70, 100);

      const lowPriority = service.calculatePriority(lowCoverage);
      const highPriority = service.calculatePriority(highCoverage);

      expect(lowPriority).toBeLessThan(highPriority);
    });

    it('should return lower score for more lines', () => {
      const fewLines = createFile('1', 'src/small.ts', 50, 50);
      const manyLines = createFile('2', 'src/large.ts', 50, 500);

      const fewLinesPriority = service.calculatePriority(fewLines);
      const manyLinesPriority = service.calculatePriority(manyLines);

      expect(manyLinesPriority).toBeLessThan(fewLinesPriority);
    });

    it('should handle zero total lines', () => {
      const zeroLines = createFile('1', 'src/empty.ts', 50, 0);

      const priority = service.calculatePriority(zeroLines);

      expect(priority).toBe(150); // 50 + 100 (fallback)
    });
  });

  describe('calculateCoverageGap', () => {
    it('should return gap to default threshold', () => {
      const file = createFile('1', 'src/file.ts', 60);

      const gap = service.calculateCoverageGap(file);

      expect(gap).toBe(20);
    });

    it('should return 0 for files at or above threshold', () => {
      const file = createFile('1', 'src/file.ts', 85);

      const gap = service.calculateCoverageGap(file);

      expect(gap).toBe(0);
    });

    it('should use custom threshold when provided', () => {
      const file = createFile('1', 'src/file.ts', 80);

      const gap = service.calculateCoverageGap(file, 90);

      expect(gap).toBe(10);
    });
  });

  describe('groupByStatus', () => {
    it('should group files by coverage status', () => {
      const files = [
        createFile('1', 'src/good.ts', 90),
        createFile('2', 'src/medium.ts', 60),
        createFile('3', 'src/low.ts', 30),
        createFile('4', 'src/also-good.ts', 85),
      ];

      const result = service.groupByStatus(files);

      expect(result.good).toHaveLength(2);
      expect(result.medium).toHaveLength(1);
      expect(result.low).toHaveLength(1);

      expect(result.good.map((f) => f.id)).toContain('1');
      expect(result.good.map((f) => f.id)).toContain('4');
      expect(result.medium[0].id).toBe('2');
      expect(result.low[0].id).toBe('3');
    });

    it('should handle empty file list', () => {
      const result = service.groupByStatus([]);

      expect(result.good).toHaveLength(0);
      expect(result.medium).toHaveLength(0);
      expect(result.low).toHaveLength(0);
    });

    it('should use custom threshold when provided', () => {
      const files = [
        createFile('1', 'src/file.ts', 95),
        createFile('2', 'src/file2.ts', 85),
      ];

      const result = service.groupByStatus(files, 90);

      expect(result.good).toHaveLength(1);
      expect(result.medium).toHaveLength(1);
      expect(result.good[0].id).toBe('1');
    });
  });

  describe('filterTypeScriptFiles', () => {
    it('should filter only TypeScript source files', () => {
      const files = [
        createFile('1', 'src/calculator.ts', 80),
        createFile('2', 'src/calculator.test.ts', 90),
        createFile('3', 'src/utils.ts', 70),
        createFile('4', 'src/styles.css', 100),
      ];

      const result = service.filterTypeScriptFiles(files);

      expect(result).toHaveLength(2);
      expect(result.map((f) => f.id)).toContain('1');
      expect(result.map((f) => f.id)).toContain('3');
    });

    it('should exclude test files', () => {
      const files = [
        createFile('1', 'src/__tests__/app.test.ts', 90),
        createFile('2', 'src/app.spec.ts', 85),
        createFile('3', 'src/app.ts', 70),
      ];

      const result = service.filterTypeScriptFiles(files);

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('3');
    });

    it('should handle empty file list', () => {
      const result = service.filterTypeScriptFiles([]);

      expect(result).toHaveLength(0);
    });
  });
});
