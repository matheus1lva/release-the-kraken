import { ImprovementJob } from '../entities/improvement-job.entity';
import { JobStatus } from '../enums/job-status.enum';

describe('ImprovementJob Entity', () => {
  describe('constructor', () => {
    it('should create a job with required properties', () => {
      const job = new ImprovementJob(
        'job-123',
        JobStatus.PENDING,
        'repo-123',
        ['file-123'],
      );

      expect(job.id).toBe('job-123');
      expect(job.status).toBe(JobStatus.PENDING);
      expect(job.fileIds).toEqual(['file-123']);
      expect(job.repositoryId).toBe('repo-123');
      expect(job.progress).toBe(0);
      expect(job.totalFiles).toBe(1);
      expect(job.processedFiles).toBe(0);
      expect(job.createdAt).toBeInstanceOf(Date);
      expect(job.prUrl).toBeUndefined();
      expect(job.error).toBeUndefined();
    });

    it('should create a job with multiple files', () => {
      const job = new ImprovementJob(
        'job-123',
        JobStatus.PENDING,
        'repo-123',
        ['file-1', 'file-2', 'file-3'],
      );

      expect(job.fileIds).toEqual(['file-1', 'file-2', 'file-3']);
      expect(job.totalFiles).toBe(3);
      expect(job.isMultiFile()).toBe(true);
    });

    it('should accept optional properties', () => {
      const job = new ImprovementJob(
        'job-123',
        JobStatus.COMPLETED,
        'repo-123',
        ['file-123'],
        'https://github.com/owner/repo/pull/42',
        undefined,
        100,
      );

      expect(job.prUrl).toBe('https://github.com/owner/repo/pull/42');
      expect(job.progress).toBe(100);
    });

    it('should throw error for invalid status', () => {
      expect(
        () =>
          new ImprovementJob(
            'job-123',
            'INVALID' as JobStatus,
            'repo-123',
            ['file-123'],
          ),
      ).toThrow('Invalid job status: INVALID');
    });
  });

  describe('markAsRunning', () => {
    it('should transition from PENDING to RUNNING', () => {
      const job = new ImprovementJob(
        'job-123',
        JobStatus.PENDING,
        'repo-123',
        ['file-123'],
      );

      job.markAsRunning();

      expect(job.status).toBe(JobStatus.RUNNING);
      expect(job.progress).toBe(5);
      expect(job.startedAt).toBeInstanceOf(Date);
    });

    it('should throw error when not PENDING', () => {
      const job = new ImprovementJob(
        'job-123',
        JobStatus.RUNNING,
        'repo-123',
        ['file-123'],
      );

      expect(() => job.markAsRunning()).toThrow(
        'Only pending jobs can be marked as running',
      );
    });
  });

  describe('updateProgress', () => {
    it('should update progress value', () => {
      const job = new ImprovementJob(
        'job-123',
        JobStatus.RUNNING,
        'repo-123',
        ['file-123'],
      );

      job.updateProgress(50);

      expect(job.progress).toBe(50);
    });

    it('should accept 0% progress', () => {
      const job = new ImprovementJob(
        'job-123',
        JobStatus.RUNNING,
        'repo-123',
        ['file-123'],
      );

      job.updateProgress(0);

      expect(job.progress).toBe(0);
    });

    it('should accept 100% progress', () => {
      const job = new ImprovementJob(
        'job-123',
        JobStatus.RUNNING,
        'repo-123',
        ['file-123'],
      );

      job.updateProgress(100);

      expect(job.progress).toBe(100);
    });

    it('should throw error for progress below 0', () => {
      const job = new ImprovementJob(
        'job-123',
        JobStatus.RUNNING,
        'repo-123',
        ['file-123'],
      );

      expect(() => job.updateProgress(-10)).toThrow(
        'Progress must be between 0 and 100',
      );
    });

    it('should throw error for progress above 100', () => {
      const job = new ImprovementJob(
        'job-123',
        JobStatus.RUNNING,
        'repo-123',
        ['file-123'],
      );

      expect(() => job.updateProgress(110)).toThrow(
        'Progress must be between 0 and 100',
      );
    });
  });

  describe('markFileProcessed', () => {
    it('should increment processed files count', () => {
      const job = new ImprovementJob(
        'job-123',
        JobStatus.RUNNING,
        'repo-123',
        ['file-1', 'file-2', 'file-3', 'file-4'],
      );

      expect(job.processedFiles).toBe(0);

      job.markFileProcessed();
      expect(job.processedFiles).toBe(1);
      expect(job.progress).toBe(30); // 10 + (1/4 * 80) = 30

      job.markFileProcessed();
      expect(job.processedFiles).toBe(2);
      expect(job.progress).toBe(50); // 10 + (2/4 * 80) = 50

      job.markFileProcessed();
      expect(job.processedFiles).toBe(3);
      expect(job.progress).toBe(70); // 10 + (3/4 * 80) = 70

      job.markFileProcessed();
      expect(job.processedFiles).toBe(4);
      expect(job.progress).toBe(90); // 10 + (4/4 * 80) = 90
    });
  });

  describe('markAsCompleted', () => {
    it('should transition from RUNNING to COMPLETED with PR URL', () => {
      const job = new ImprovementJob(
        'job-123',
        JobStatus.RUNNING,
        'repo-123',
        ['file-123'],
      );

      const prUrl = 'https://github.com/owner/repo/pull/42';
      job.markAsCompleted(prUrl);

      expect(job.status).toBe(JobStatus.COMPLETED);
      expect(job.prUrl).toBe(prUrl);
      expect(job.progress).toBe(100);
      expect(job.completedAt).toBeInstanceOf(Date);
    });

    it('should throw error when not RUNNING', () => {
      const job = new ImprovementJob(
        'job-123',
        JobStatus.PENDING,
        'repo-123',
        ['file-123'],
      );

      expect(() => job.markAsCompleted('https://github.com/owner/repo/pull/42')).toThrow(
        'Only running jobs can be marked as completed',
      );
    });
  });

  describe('markAsFailed', () => {
    it('should transition to FAILED with error message', () => {
      const job = new ImprovementJob(
        'job-123',
        JobStatus.RUNNING,
        'repo-123',
        ['file-123'],
      );

      job.markAsFailed('Test generation failed');

      expect(job.status).toBe(JobStatus.FAILED);
      expect(job.error).toBe('Test generation failed');
      expect(job.completedAt).toBeInstanceOf(Date);
    });

    it('should allow failing from PENDING', () => {
      const job = new ImprovementJob(
        'job-123',
        JobStatus.PENDING,
        'repo-123',
        ['file-123'],
      );

      job.markAsFailed('Queue error');

      expect(job.status).toBe(JobStatus.FAILED);
      expect(job.error).toBe('Queue error');
    });

    it('should throw error when COMPLETED', () => {
      const job = new ImprovementJob(
        'job-123',
        JobStatus.COMPLETED,
        'repo-123',
        ['file-123'],
        'https://github.com/owner/repo/pull/42',
      );

      expect(() => job.markAsFailed('Error')).toThrow(
        'Completed jobs cannot be marked as failed',
      );
    });
  });

  describe('isTerminal', () => {
    it('should return true for COMPLETED jobs', () => {
      const job = new ImprovementJob(
        'job-123',
        JobStatus.COMPLETED,
        'repo-123',
        ['file-123'],
      );

      expect(job.isTerminal()).toBe(true);
    });

    it('should return true for FAILED jobs', () => {
      const job = new ImprovementJob(
        'job-123',
        JobStatus.FAILED,
        'repo-123',
        ['file-123'],
      );

      expect(job.isTerminal()).toBe(true);
    });

    it('should return false for PENDING jobs', () => {
      const job = new ImprovementJob(
        'job-123',
        JobStatus.PENDING,
        'repo-123',
        ['file-123'],
      );

      expect(job.isTerminal()).toBe(false);
    });

    it('should return false for RUNNING jobs', () => {
      const job = new ImprovementJob(
        'job-123',
        JobStatus.RUNNING,
        'repo-123',
        ['file-123'],
      );

      expect(job.isTerminal()).toBe(false);
    });
  });

  describe('canRetry', () => {
    it('should return true for FAILED jobs', () => {
      const job = new ImprovementJob(
        'job-123',
        JobStatus.FAILED,
        'repo-123',
        ['file-123'],
      );

      expect(job.canRetry()).toBe(true);
    });

    it('should return false for PENDING jobs', () => {
      const job = new ImprovementJob(
        'job-123',
        JobStatus.PENDING,
        'repo-123',
        ['file-123'],
      );

      expect(job.canRetry()).toBe(false);
    });

    it('should return false for RUNNING jobs', () => {
      const job = new ImprovementJob(
        'job-123',
        JobStatus.RUNNING,
        'repo-123',
        ['file-123'],
      );

      expect(job.canRetry()).toBe(false);
    });

    it('should return false for COMPLETED jobs', () => {
      const job = new ImprovementJob(
        'job-123',
        JobStatus.COMPLETED,
        'repo-123',
        ['file-123'],
      );

      expect(job.canRetry()).toBe(false);
    });
  });

  describe('getDuration', () => {
    it('should return null if job not started', () => {
      const job = new ImprovementJob(
        'job-123',
        JobStatus.PENDING,
        'repo-123',
        ['file-123'],
      );

      expect(job.getDuration()).toBeNull();
    });

    it('should return duration for running job', () => {
      const job = new ImprovementJob(
        'job-123',
        JobStatus.PENDING,
        'repo-123',
        ['file-123'],
      );

      job.markAsRunning();

      // Should return a positive duration
      const duration = job.getDuration();
      expect(duration).not.toBeNull();
      expect(duration).toBeGreaterThanOrEqual(0);
    });

    it('should return fixed duration for completed job', () => {
      const job = new ImprovementJob(
        'job-123',
        JobStatus.PENDING,
        'repo-123',
        ['file-123'],
      );

      job.markAsRunning();

      // Simulate some time passing
      const startTime = job.startedAt!.getTime();

      job.markAsCompleted('https://github.com/owner/repo/pull/42');

      const duration = job.getDuration();
      expect(duration).not.toBeNull();
      expect(duration).toBeGreaterThanOrEqual(0);
      expect(job.completedAt!.getTime() - startTime).toBe(duration);
    });
  });

  describe('getFileCount', () => {
    it('should return the number of files', () => {
      const job = new ImprovementJob(
        'job-123',
        JobStatus.PENDING,
        'repo-123',
        ['file-1', 'file-2', 'file-3'],
      );

      expect(job.getFileCount()).toBe(3);
    });

    it('should return 0 for empty file list', () => {
      const job = new ImprovementJob(
        'job-123',
        JobStatus.PENDING,
        'repo-123',
        [],
      );

      expect(job.getFileCount()).toBe(0);
    });
  });

  describe('isMultiFile', () => {
    it('should return true for jobs with multiple files', () => {
      const job = new ImprovementJob(
        'job-123',
        JobStatus.PENDING,
        'repo-123',
        ['file-1', 'file-2'],
      );

      expect(job.isMultiFile()).toBe(true);
    });

    it('should return false for jobs with single file', () => {
      const job = new ImprovementJob(
        'job-123',
        JobStatus.PENDING,
        'repo-123',
        ['file-1'],
      );

      expect(job.isMultiFile()).toBe(false);
    });

    it('should return false for jobs with no files', () => {
      const job = new ImprovementJob(
        'job-123',
        JobStatus.PENDING,
        'repo-123',
        [],
      );

      expect(job.isMultiFile()).toBe(false);
    });
  });
});
