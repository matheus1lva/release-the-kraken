import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ImprovementJobRepository } from '../database/repositories/improvement-job.repository';
import { JobProcessorService } from './job-processor.service';
import { JobStatus } from '../../domain/enums/job-status.enum';

/**
 * Background Job Worker Service
 * 
 * Polls the database for pending jobs and processes them.
 * Ensures only one job per repository runs at a time (serialization).
 * 
 * Features:
 * - Configurable poll interval
 * - Graceful shutdown
 * - Repository-level job serialization
 * - Automatic retry on transient failures
 */
@Injectable()
export class JobWorkerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(JobWorkerService.name);
  private pollInterval: NodeJS.Timeout | null = null;
  private isProcessing = false;
  private isShuttingDown = false;
  
  // Track which repositories have active jobs
  private readonly activeRepositories = new Set<string>();

  constructor(
    private readonly jobRepository: ImprovementJobRepository,
    private readonly jobProcessor: JobProcessorService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Start the background worker on module init
   */
  onModuleInit() {
    const pollIntervalMs = this.configService.get<number>('JOB_POLL_INTERVAL_MS') || 5000;
    
    this.logger.log(`Starting job worker with ${pollIntervalMs}ms poll interval`);
    
    this.pollInterval = setInterval(() => {
      this.pollAndProcessJobs();
    }, pollIntervalMs);

    // Also run immediately on startup
    this.pollAndProcessJobs();
  }

  /**
   * Stop the worker gracefully on module destroy
   */
  async onModuleDestroy() {
    this.logger.log('Shutting down job worker...');
    this.isShuttingDown = true;

    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }

    // Wait for current processing to complete (with timeout)
    const maxWaitMs = 30000; // 30 seconds
    const startTime = Date.now();
    
    while (this.isProcessing && Date.now() - startTime < maxWaitMs) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    if (this.isProcessing) {
      this.logger.warn('Shutdown timeout - worker still processing');
    } else {
      this.logger.log('Job worker shutdown complete');
    }
  }

  /**
   * Poll for pending jobs and process them
   */
  private async pollAndProcessJobs(): Promise<void> {
    // Skip if already processing or shutting down
    if (this.isProcessing || this.isShuttingDown) {
      return;
    }

    this.isProcessing = true;

    try {
      // Find all pending jobs
      const pendingJobs = await this.jobRepository.findPending();

      if (pendingJobs.length === 0) {
        return;
      }

      this.logger.debug(`Found ${pendingJobs.length} pending jobs`);

      // Process jobs (one per repository at a time)
      for (const job of pendingJobs) {
        if (this.isShuttingDown) {
          break;
        }

        // Skip if repository already has an active job
        if (this.activeRepositories.has(job.repositoryId)) {
          this.logger.debug(
            `Skipping job ${job.id} - repository ${job.repositoryId} has active job`,
          );
          continue;
        }

        // Mark repository as active
        this.activeRepositories.add(job.repositoryId);

        try {
          await this.processJob(job.id);
        } finally {
          // Release repository lock
          this.activeRepositories.delete(job.repositoryId);
        }
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      this.logger.error(`Error polling for jobs: ${errorMessage}`);
    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * Process a single job
   */
  private async processJob(jobId: string): Promise<void> {
    this.logger.log(`Processing job: ${jobId}`);

    try {
      // Get GitHub token from environment
      const githubToken = this.configService.get<string>('GITHUB_TOKEN');
      
      if (!githubToken) {
        throw new Error('GITHUB_TOKEN not configured - cannot process jobs');
      }

      await this.jobProcessor.processJob(jobId, githubToken);
      
      this.logger.log(`Job ${jobId} completed successfully`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      this.logger.error(`Job ${jobId} failed: ${errorMessage}`);
      
      // Job failure is already handled by JobProcessorService
      // which marks the job as FAILED in the database
    }
  }

  /**
   * Get worker status (for monitoring)
   */
  getStatus(): {
    isRunning: boolean;
    isProcessing: boolean;
    activeRepositories: string[];
  } {
    return {
      isRunning: this.pollInterval !== null,
      isProcessing: this.isProcessing,
      activeRepositories: Array.from(this.activeRepositories),
    };
  }
}
