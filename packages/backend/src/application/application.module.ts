import { Module } from '@nestjs/common';
import { DatabaseModule } from '../infrastructure/database/database.module';
import { GitHubModule } from '../infrastructure/github/github.module';
import { AIModule } from '../infrastructure/ai/ai.module';
import { QueueModule } from '../infrastructure/queue/queue.module';
import { FileSystemModule } from '../infrastructure/file-system/file-system.module';
import { TestRunnerModule } from '../infrastructure/test-runner/test-runner.module';
import { AnalyzeRepositoryUseCase } from './use-cases/analyze-repository.use-case';
import { TriggerImprovementUseCase } from './use-cases/trigger-improvement.use-case';
import { GetJobStatusUseCase } from './use-cases/get-job-status.use-case';
import { ListLowCoverageFilesUseCase } from './use-cases/list-files.use-case';
import { ListJobsUseCase } from './use-cases/list-jobs.use-case';
import { CoverageAnalyzerDomainService } from '../domain/services/coverage-analyzer.service';

/**
 * Application Module
 * Contains all use cases and domain services
 * Orchestrates business workflows
 */
@Module({
  imports: [
    DatabaseModule,
    GitHubModule,
    AIModule,
    QueueModule,
    FileSystemModule,
    TestRunnerModule,
  ],
  providers: [
    // Domain Services
    CoverageAnalyzerDomainService,

    // Use Cases
    AnalyzeRepositoryUseCase,
    TriggerImprovementUseCase,
    GetJobStatusUseCase,
    ListLowCoverageFilesUseCase,
    ListJobsUseCase,
  ],
  exports: [
    // Export use cases for presentation layer
    AnalyzeRepositoryUseCase,
    TriggerImprovementUseCase,
    GetJobStatusUseCase,
    ListLowCoverageFilesUseCase,
    ListJobsUseCase,
    
    // Export modules so CLI can access repositories
    DatabaseModule,
  ],
})
export class ApplicationModule {}
