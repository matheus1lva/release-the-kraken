import { Injectable, Logger } from '@nestjs/common';
import { ImprovementJob } from '../../domain/entities/improvement-job.entity';

/**
 * Job Queue Service (Infrastructure Layer)
 * Implements in-memory job queue with repository-level serialization
 * Requirement: Only ONE job per repository runs at a time
 */
@Injectable()
export class JobQueueService {
  private readonly logger = new Logger(JobQueueService.name);

  // Maps repository ID to list of queued job IDs
  private readonly repositoryQueues = new Map<string, string[]>();

  // Maps repository ID to currently processing job ID
  private readonly activeJobs = new Map<string, string>();

  // Callbacks for job processing
  private readonly processingCallbacks = new Map<
    string,
    (jobId: string) => Promise<void>
  >();

  /**
   * Enqueues a job for processing
   * Implements serialization: only one job per repository at a time
   * @param job Job to enqueue
   * @param processor Callback to process the job
   */
  async enqueue(
    job: ImprovementJob,
    processor: (jobId: string) => Promise<void>,
  ): Promise<void> {
    const { repositoryId, id: jobId } = job;

    this.logger.log(`Enqueueing job ${jobId} for repository ${repositoryId}`);

    // Add to repository queue
    const queue = this.repositoryQueues.get(repositoryId) || [];
    queue.push(jobId);
    this.repositoryQueues.set(repositoryId, queue);

    // Store processor callback
    this.processingCallbacks.set(jobId, processor);

    // If no job is currently running for this repository, start processing
    if (!this.activeJobs.has(repositoryId)) {
      await this.processNext(repositoryId);
    } else {
      this.logger.log(
        `Job ${jobId} queued, waiting for active job ${this.activeJobs.get(repositoryId)} to complete`,
      );
    }
  }

  /**
   * Processes the next job in the queue for a repository
   * @param repositoryId Repository ID
   */
  private async processNext(repositoryId: string): Promise<void> {
    const queue = this.repositoryQueues.get(repositoryId) || [];

    if (queue.length === 0) {
      // No more jobs in queue
      this.activeJobs.delete(repositoryId);
      this.repositoryQueues.delete(repositoryId);
      this.logger.log(`Queue empty for repository ${repositoryId}`);
      return;
    }

    // Get next job
    const jobId = queue.shift()!;
    this.repositoryQueues.set(repositoryId, queue);
    this.activeJobs.set(repositoryId, jobId);

    this.logger.log(`Processing job ${jobId} for repository ${repositoryId}`);

    try {
      // Execute processor callback
      const processor = this.processingCallbacks.get(jobId);
      if (processor) {
        await processor(jobId);
        this.processingCallbacks.delete(jobId);
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      this.logger.error(`Job ${jobId} processing failed: ${errorMessage}`);
    } finally {
      // Process next job in queue
      this.activeJobs.delete(repositoryId);
      await this.processNext(repositoryId);
    }
  }

  /**
   * Gets the queue status for a repository
   * @param repositoryId Repository ID
   * @returns Queue information
   */
  getQueueStatus(repositoryId: string): {
    activeJobId: string | undefined;
    queuedJobIds: string[];
    queueLength: number;
  } {
    return {
      activeJobId: this.activeJobs.get(repositoryId),
      queuedJobIds: this.repositoryQueues.get(repositoryId) || [],
      queueLength: (this.repositoryQueues.get(repositoryId) || []).length,
    };
  }

  /**
   * Gets all active jobs across all repositories
   */
  getAllActiveJobs(): Map<string, string> {
    return new Map(this.activeJobs);
  }
}
