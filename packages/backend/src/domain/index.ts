// Domain Entities
export { Repository } from './entities/repository.entity';
export { CoverageFile } from './entities/coverage-file.entity';
export { ImprovementJob } from './entities/improvement-job.entity';

// Domain Value Objects
export { CoveragePercentage } from './value-objects/coverage-percentage.vo';
export { GitHubUrl } from './value-objects/github-url.vo';

// Domain Enums
export { JobStatus } from './enums/job-status.enum';

// Domain Services
export { CoverageAnalyzerDomainService } from './services/coverage-analyzer.service';

// Domain Ports (Interfaces) - use export type for interfaces
export type {
  IAIProvider,
  TestGenerationContext,
  GeneratedTestResult,
} from './ports/ai-provider.interface';
export type { IRepositoryRepository } from './ports/repository.interface';
export type { ICoverageFileRepository } from './ports/coverage-file.interface';
export type { IImprovementJobRepository } from './ports/improvement-job.interface';
