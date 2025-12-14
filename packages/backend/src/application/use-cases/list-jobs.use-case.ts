import { Injectable, Logger } from '@nestjs/common';
import { ImprovementJobRepository } from '../../infrastructure/database/repositories/improvement-job.repository';
import { RepositoryRepository } from '../../infrastructure/database/repositories/repository.repository';
import {
  ListJobsResponseDto,
  JobStatusResponseDto,
} from '../dto/job-status.dto';

/**
 * Use Case: List All Jobs
 * Returns all jobs with basic info
 */
@Injectable()
export class ListJobsUseCase {
  private readonly logger = new Logger(ListJobsUseCase.name);

  constructor(
    private readonly jobRepository: ImprovementJobRepository,
    private readonly repositoryRepository: RepositoryRepository,
  ) {}

  async execute(): Promise<ListJobsResponseDto> {
    this.logger.log('Listing all jobs');

    // Fetch all jobs
    const jobs = await this.jobRepository.findAll();

    // Map to DTOs
    const jobDtos: JobStatusResponseDto[] = await Promise.all(
      jobs.map(async (job) => {
        const repository = await this.repositoryRepository.findById(
          job.repositoryId,
        );
        const duration = job.getDuration();

        return {
          id: job.id,
          status: job.status,
          repositoryId: job.repositoryId,
          repositoryName: repository?.getFullName(),
          fileIds: job.fileIds,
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
      }),
    );

    return {
      jobs: jobDtos,
      total: jobDtos.length,
    };
  }
}
