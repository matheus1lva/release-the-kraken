import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { ImprovementJob } from '../../domain/entities/improvement-job.entity';
import { JobStatus } from '../../domain/enums/job-status.enum';
import { ImprovementJobRepository } from '../../infrastructure/database/repositories/improvement-job.repository';
import { CoverageFileRepository } from '../../infrastructure/database/repositories/coverage-file.repository';
import { JobQueueService } from '../../infrastructure/queue/job-queue.service';
import { JobProcessorService } from '../../infrastructure/queue/job-processor.service';
import {
  TriggerImprovementWithTokenDto,
  TriggerImprovementResponseDto,
} from '../dto/trigger-improvement.dto';

/**
 * Use Case: Trigger Coverage Improvement
 * Orchestrates: Create job → Queue for processing → Return job ID
 */
@Injectable()
export class TriggerImprovementUseCase {
  private readonly logger = new Logger(TriggerImprovementUseCase.name);

  constructor(
    private readonly jobRepository: ImprovementJobRepository,
    private readonly fileRepository: CoverageFileRepository,
    private readonly jobQueue: JobQueueService,
    private readonly jobProcessor: JobProcessorService,
  ) {}

  async execute(
    dto: TriggerImprovementWithTokenDto,
  ): Promise<TriggerImprovementResponseDto> {
    // Handle repository ID (trigger for all low-coverage files)
    if (dto.repositoryId) {
      return this.triggerForRepository(
        dto as TriggerImprovementWithTokenDto & { repositoryId: string },
      );
    }

    // Handle single file ID
    if (dto.fileId) {
      return this.triggerForFile(
        dto as TriggerImprovementWithTokenDto & { fileId: string },
      );
    }

    throw new Error('Either fileId or repositoryId must be provided');
  }

  private async triggerForFile(
    dto: TriggerImprovementWithTokenDto & { fileId: string },
  ): Promise<TriggerImprovementResponseDto> {
    this.logger.log(`Triggering improvement for file: ${dto.fileId}`);

    // Fetch file to validate it exists
    const file = await this.fileRepository.findById(dto.fileId);
    if (!file) {
      throw new NotFoundException(`File ${dto.fileId} not found`);
    }

    // Check if file needs improvement
    if (!file.needsImprovement(80)) {
      throw new Error(
        `File ${file.filePath} already has sufficient coverage (${file.coveragePercentage}%)`,
      );
    }

    // Create ImprovementJob domain entity
    const job = new ImprovementJob(
      uuidv4(),
      JobStatus.PENDING,
      file.id,
      file.repositoryId,
    );

    // Save job
    await this.jobRepository.save(job);

    this.logger.log(`Job created: ${job.id}`);

    // Enqueue job for processing
    await this.jobQueue.enqueue(job, async (jobId: string) => {
      await this.jobProcessor.processJob(jobId, dto.githubToken);
    });

    // Return response
    return {
      jobId: job.id,
      fileId: file.id,
      filePath: file.filePath,
      status: job.status,
      message: `Job queued for processing. File: ${file.filePath}`,
    };
  }

  private async triggerForRepository(
    dto: TriggerImprovementWithTokenDto & { repositoryId: string },
  ): Promise<TriggerImprovementResponseDto> {
    // Get all low-coverage files for the repository
    const files = await this.fileRepository.findByRepositoryId(
      dto.repositoryId,
    );

    if (files.length === 0) {
      throw new NotFoundException(
        `No files found for repository ${dto.repositoryId}`,
      );
    }

    // Filter to files that need improvement
    const lowCoverageFiles = files.filter((file) => file.needsImprovement(80));

    if (lowCoverageFiles.length === 0) {
      throw new Error(
        `All files in repository ${dto.repositoryId} already have sufficient coverage`,
      );
    }

    this.logger.log(
      `Found ${lowCoverageFiles.length} files needing improvement`,
    );

    // Create jobs for all low-coverage files
    const jobs = lowCoverageFiles.map(
      (file) =>
        new ImprovementJob(
          uuidv4(),
          JobStatus.PENDING,
          file.id,
          file.repositoryId,
        ),
    );

    // Save all jobs
    for (const job of jobs) {
      await this.jobRepository.save(job);
      this.logger.log(`Job created: ${job.id} for file ${job.fileId}`);

      // Enqueue job for processing
      await this.jobQueue.enqueue(job, async (jobId: string) => {
        await this.jobProcessor.processJob(jobId, dto.githubToken);
      });
    }

    // Return response for the first job (as a representative)
    const firstJob = jobs[0];
    const firstFile = lowCoverageFiles[0];

    return {
      jobId: firstJob.id,
      fileId: firstFile.id,
      filePath: firstFile.filePath,
      status: firstJob.status,
      message: `Created ${jobs.length} jobs for repository. First job: ${firstFile.filePath}`,
    };
  }
}
