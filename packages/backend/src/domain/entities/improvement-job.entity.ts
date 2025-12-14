import { JobStatus } from '../enums/job-status.enum';

/**
 * Represents a file being processed within a job
 */
export interface JobFile {
  fileId: string;
  filePath: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  error?: string;
}

/**
 * ImprovementJob domain entity (Aggregate Root)
 * Represents a test generation job for improving coverage of multiple files
 * 
 * A single job processes all low-coverage files in a repository and creates
 * one PR with all the generated tests.
 */
export class ImprovementJob {
  public createdAt: Date;
  public startedAt?: Date;
  public completedAt?: Date;

  constructor(
    public id: string,
    public status: JobStatus,
    public repositoryId: string,
    public fileIds: string[] = [],
    public prUrl?: string,
    public error?: string,
    public progress: number = 0,
    public processedFiles: number = 0,
    public totalFiles: number = 0,
  ) {
    this.createdAt = new Date();
    this.totalFiles = fileIds.length;
    this.validateStatus();
  }

  /**
   * Validates status transitions
   */
  private validateStatus(): void {
    const validStatuses = Object.values(JobStatus);
    if (!validStatuses.includes(this.status)) {
      throw new Error(`Invalid job status: ${this.status}`);
    }
  }

  /**
   * Marks the job as running
   */
  markAsRunning(): void {
    if (this.status !== JobStatus.PENDING) {
      throw new Error('Only pending jobs can be marked as running');
    }
    this.status = JobStatus.RUNNING;
    this.startedAt = new Date();
    this.progress = 5;
  }

  /**
   * Updates job progress
   */
  updateProgress(progress: number): void {
    if (progress < 0 || progress > 100) {
      throw new Error('Progress must be between 0 and 100');
    }
    this.progress = progress;
  }

  /**
   * Marks a file as processed and updates progress
   */
  markFileProcessed(): void {
    this.processedFiles++;
    // Calculate progress: reserve 10% for setup and 10% for PR creation
    // Files take 80% of the progress
    if (this.totalFiles > 0) {
      const fileProgress = (this.processedFiles / this.totalFiles) * 80;
      this.progress = Math.round(10 + fileProgress);
    }
  }

  /**
   * Marks the job as completed with PR URL
   */
  markAsCompleted(prUrl: string): void {
    if (this.status !== JobStatus.RUNNING) {
      throw new Error('Only running jobs can be marked as completed');
    }
    this.status = JobStatus.COMPLETED;
    this.prUrl = prUrl;
    this.completedAt = new Date();
    this.progress = 100;
  }

  /**
   * Marks the job as failed with error message
   */
  markAsFailed(error: string): void {
    if (this.status === JobStatus.COMPLETED) {
      throw new Error('Completed jobs cannot be marked as failed');
    }
    this.status = JobStatus.FAILED;
    this.error = error;
    this.completedAt = new Date();
  }

  /**
   * Checks if the job is in a terminal state
   */
  isTerminal(): boolean {
    return (
      this.status === JobStatus.COMPLETED || this.status === JobStatus.FAILED
    );
  }

  /**
   * Checks if the job can be retried
   */
  canRetry(): boolean {
    return this.status === JobStatus.FAILED;
  }

  /**
   * Gets the duration of the job in milliseconds
   */
  getDuration(): number | null {
    if (!this.startedAt) return null;
    const endTime = this.completedAt || new Date();
    return endTime.getTime() - this.startedAt.getTime();
  }

  /**
   * Gets the number of files in this job
   */
  getFileCount(): number {
    return this.totalFiles;
  }

  /**
   * Checks if job has multiple files
   */
  isMultiFile(): boolean {
    return this.totalFiles > 1;
  }
}
