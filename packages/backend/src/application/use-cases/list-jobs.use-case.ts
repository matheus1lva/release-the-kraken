import { Injectable, Logger } from '@nestjs/common';
import { ImprovementJobRepository } from '../../infrastructure/database/repositories/improvement-job.repository';
import { CoverageFileRepository } from '../../infrastructure/database/repositories/coverage-file.repository';
import {
  ListJobsResponseDto,
  JobStatusResponseDto,
} from '../dto/job-status.dto';

/**
 * Use Case: List All Jobs
 * Orchestrates: Fetch all jobs → Map to DTOs
 */
@Injectable()
export class ListJobsUseCase {
  private readonly logger = new Logger(ListJobsUseCase.name);

  constructor(
    private readonly jobRepository: ImprovementJobRepository,
    private readonly fileRepository: CoverageFileRepository,
  ) {}

  async execute(): Promise<ListJobsResponseDto> {
    this.logger.log('Listing all jobs');

    // Fetch all jobs
    const jobs = await this.jobRepository.findAll();

    // Map to DTOs (with file info)
    const jobDtos: JobStatusResponseDto[] = await Promise.all(
      jobs.map(async (job) => {
        const file = await this.fileRepository.findById(job.fileId);
        const duration = job.getDuration();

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
      }),
    );

    return {
      jobs: jobDtos,
      total: jobDtos.length,
    };
  }
}
