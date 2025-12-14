import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { ImprovementJob } from '../../domain/entities/improvement-job.entity';
import { JobStatus } from '../../domain/enums/job-status.enum';
import { ImprovementJobRepository } from '../../infrastructure/database/repositories/improvement-job.repository';
import { CoverageFileRepository } from '../../infrastructure/database/repositories/coverage-file.repository';
import { RepositoryRepository } from '../../infrastructure/database/repositories/repository.repository';
import {
  TriggerImprovementWithTokenDto,
  TriggerImprovementResponseDto,
} from '../dto/trigger-improvement.dto';

/**
 * Use Case: Trigger Coverage Improvement
 * 
 * Creates a SINGLE job that processes ALL low-coverage files in a repository.
 * The job will generate tests for all files and create ONE pull request.
 * 
 * Flow:
 * 1. Validate repository exists
 * 2. Find all low-coverage files (or use provided fileIds)
 * 3. Create single ImprovementJob with all file IDs
 * 4. Save job to database (background worker will pick it up)
 * 5. Return job info
 */
@Injectable()
export class TriggerImprovementUseCase {
  private readonly logger = new Logger(TriggerImprovementUseCase.name);

  constructor(
    private readonly jobRepository: ImprovementJobRepository,
    private readonly fileRepository: CoverageFileRepository,
    private readonly repositoryRepository: RepositoryRepository,
  ) {}

  async execute(
    dto: TriggerImprovementWithTokenDto,
  ): Promise<TriggerImprovementResponseDto> {
    this.logger.log(`Triggering improvement for repository: ${dto.repositoryId}`);

    // 1. Validate repository exists
    const repository = await this.repositoryRepository.findById(dto.repositoryId);
    if (!repository) {
      throw new NotFoundException(`Repository ${dto.repositoryId} not found`);
    }

    // 2. Get files to improve
    let filesToImprove;
    
    if (dto.fileIds && dto.fileIds.length > 0) {
      // Use provided file IDs
      const allFiles = await Promise.all(
        dto.fileIds.map(id => this.fileRepository.findById(id))
      );
      filesToImprove = allFiles.filter(f => f !== null);
      
      if (filesToImprove.length === 0) {
        throw new NotFoundException('None of the provided file IDs were found');
      }
    } else {
      // Get all low-coverage files for the repository
      const allFiles = await this.fileRepository.findByRepositoryId(dto.repositoryId);
      
      if (allFiles.length === 0) {
        throw new NotFoundException(
          `No files found for repository ${dto.repositoryId}. Run analysis first.`,
        );
      }

      // Filter to files that need improvement
      filesToImprove = allFiles.filter((file) => file.needsImprovement(80));

      if (filesToImprove.length === 0) {
        throw new Error(
          `All files in repository ${repository.getFullName()} already have sufficient coverage (>= 80%)`,
        );
      }
    }

    this.logger.log(
      `Found ${filesToImprove.length} files needing improvement in ${repository.getFullName()}`,
    );

    // 3. Check for existing pending/running jobs for this repository
    const existingJobs = await this.jobRepository.findByRepositoryId(dto.repositoryId);
    const activeJob = existingJobs.find(j => 
      j.status === JobStatus.PENDING || j.status === JobStatus.RUNNING
    );
    
    if (activeJob) {
      throw new Error(
        `Repository ${repository.getFullName()} already has an active job (${activeJob.id}). Wait for it to complete.`,
      );
    }

    // 4. Create single ImprovementJob with all file IDs
    const fileIds = filesToImprove.map(f => f.id);
    
    const job = new ImprovementJob(
      uuidv4(),
      JobStatus.PENDING,
      dto.repositoryId,
      fileIds,
    );

    // 5. Save job to database
    await this.jobRepository.save(job);

    this.logger.log(
      `Job created: ${job.id} with ${fileIds.length} files for ${repository.getFullName()}`,
    );

    // 6. Return response
    return {
      jobId: job.id,
      repositoryId: dto.repositoryId,
      repositoryName: repository.getFullName(),
      status: job.status,
      totalFiles: filesToImprove.length,
      files: filesToImprove.map(f => ({
        id: f.id,
        filePath: f.filePath,
        coveragePercentage: f.coveragePercentage,
      })),
      message: `Job created with ${filesToImprove.length} files. Use 'status ${job.id}' to check progress.`,
    };
  }
}
