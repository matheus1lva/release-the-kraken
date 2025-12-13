import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ImprovementJobRepository } from '../../infrastructure/database/repositories/improvement-job.repository';
import { CoverageFileRepository } from '../../infrastructure/database/repositories/coverage-file.repository';
import { JobStatusResponseDto } from '../dto/job-status.dto';

/**
 * Use Case: Get Job Status
 * Orchestrates: Fetch job → Fetch file info → Return status
 */
@Injectable()
export class GetJobStatusUseCase {
  private readonly logger = new Logger(GetJobStatusUseCase.name);

  constructor(
    private readonly jobRepository: ImprovementJobRepository,
    private readonly fileRepository: CoverageFileRepository,
  ) {}

  async execute(jobId: string): Promise<JobStatusResponseDto> {
    this.logger.log(`Fetching job status: ${jobId}`);

    // Fetch job
    const job = await this.jobRepository.findById(jobId);
    if (!job) {
      throw new NotFoundException(`Job ${jobId} not found`);
    }

    // Fetch file info
    const file = await this.fileRepository.findById(job.fileId);

    // Calculate duration if job has started
    const duration = job.getDuration();

    // Map to response DTO
    return {
      id: job.id,
      status: job.status,
      fileId: job.fileId,
      filePath: file?.filePath,
      repositoryId: job.repositoryId,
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
