import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ImprovementJobRepository } from '../../infrastructure/database/repositories/improvement-job.repository';
import { CoverageFileRepository } from '../../infrastructure/database/repositories/coverage-file.repository';
import { RepositoryRepository } from '../../infrastructure/database/repositories/repository.repository';
import { JobStatusResponseDto } from '../dto/job-status.dto';

/**
 * Use Case: Get Job Status
 * Returns detailed status of a job including file information
 */
@Injectable()
export class GetJobStatusUseCase {
  private readonly logger = new Logger(GetJobStatusUseCase.name);

  constructor(
    private readonly jobRepository: ImprovementJobRepository,
    private readonly fileRepository: CoverageFileRepository,
    private readonly repositoryRepository: RepositoryRepository,
  ) {}

  async execute(jobId: string): Promise<JobStatusResponseDto> {
    this.logger.log(`Fetching job status: ${jobId}`);

    // Fetch job
    const job = await this.jobRepository.findById(jobId);
    if (!job) {
      throw new NotFoundException(`Job ${jobId} not found`);
    }

    // Fetch repository info
    const repository = await this.repositoryRepository.findById(job.repositoryId);

    // Fetch file info for all files in job
    const files = await Promise.all(
      job.fileIds.map(async (fileId) => {
        const file = await this.fileRepository.findById(fileId);
        if (file) {
          return {
            id: file.id,
            filePath: file.filePath,
            coveragePercentage: file.coveragePercentage,
          };
        }
        return null;
      }),
    );

    // Filter out nulls
    const validFiles = files.filter((f) => f !== null);

    // Calculate duration if job has started
    const duration = job.getDuration();

    // Map to response DTO
    return {
      id: job.id,
      status: job.status,
      repositoryId: job.repositoryId,
      repositoryName: repository?.getFullName(),
      fileIds: job.fileIds,
      files: validFiles,
      totalFiles: job.totalFiles,
      processedFiles: job.processedFiles,
      progress: job.progress,
      prUrl: job.prUrl,
      error: job.error,
      createdAt: job.createdAt,
      startedAt: job.startedAt,
      completedAt: job.completedAt,
      duration,
    };
  }
}
