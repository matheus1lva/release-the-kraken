import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { GitHubModule } from '../github/github.module';
import { AIModule } from '../ai/ai.module';
import { FileSystemModule } from '../file-system/file-system.module';
import { JobQueueService } from './job-queue.service';
import { JobProcessorService } from './job-processor.service';
import { JobWorkerService } from './job-worker.service';

/**
 * Queue Module (Infrastructure Layer)
 * Provides job queue, processor, and background worker for test improvement
 *
 * Components:
 * - JobQueueService: In-memory queue with repository serialization (legacy, for immediate processing)
 * - JobProcessorService: Processes jobs (generates tests, creates PRs)
 * - JobWorkerService: Background worker that polls for pending jobs
 *
 * Dependencies:
 * - DatabaseModule: For job/file/repository repositories
 * - GitHubModule: For GitHub API operations
 * - AIModule: For Claude CLI test generation
 * - FileSystemModule: For real file discovery in cloned repos
 */
@Module({
  imports: [DatabaseModule, GitHubModule, AIModule, FileSystemModule],
  providers: [JobQueueService, JobProcessorService, JobWorkerService],
  exports: [JobQueueService, JobProcessorService, JobWorkerService],
})
export class QueueModule {}
