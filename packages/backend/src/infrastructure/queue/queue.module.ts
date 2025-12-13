import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { GitHubModule } from '../github/github.module';
import { AIModule } from '../ai/ai.module';
import { FileSystemModule } from '../file-system/file-system.module';
import { JobQueueService } from './job-queue.service';
import { JobProcessorService } from './job-processor.service';

/**
 * Queue Module (Infrastructure Layer)
 * Provides job queue and processor for background test improvement
 *
 * Dependencies:
 * - DatabaseModule: For job/file/repository repositories
 * - GitHubModule: For GitHub API operations
 * - AIModule: For Claude CLI test generation
 * - FileSystemModule: For real file discovery in cloned repos
 */
@Module({
  imports: [DatabaseModule, GitHubModule, AIModule, FileSystemModule],
  providers: [JobQueueService, JobProcessorService],
  exports: [JobQueueService, JobProcessorService],
})
export class QueueModule {}
