import { JobStatus } from '../enums/job-status.enum';

/**
 * ImprovementJob domain entity (Aggregate Root)
 * Represents a test generation job for improving coverage
 */
export class ImprovementJob {
  public createdAt: Date;
  public startedAt?: Date;
  public completedAt?: Date;

  constructor(
    public id: string,
    public status: JobStatus,
    public fileId: string,
    public repositoryId: string,
    public prUrl?: string,
    public error?: string,
    public progress: number = 0,
  ) {
    this.createdAt = new Date();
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
    this.progress = 10;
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
}
