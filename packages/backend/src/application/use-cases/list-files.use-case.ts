import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { RepositoryRepository } from '../../infrastructure/database/repositories/repository.repository';
import { CoverageFileRepository } from '../../infrastructure/database/repositories/coverage-file.repository';
import { CoverageAnalyzerDomainService } from '../../domain/services/coverage-analyzer.service';
import { CoverageFileSummaryDto } from '../dto/analyze-repository.dto';

/**
 * Use Case: List Low Coverage Files
 * Orchestrates: Fetch repository → Fetch files → Filter low coverage
 */
@Injectable()
export class ListLowCoverageFilesUseCase {
  private readonly logger = new Logger(ListLowCoverageFilesUseCase.name);

  constructor(
    private readonly repositoryRepository: RepositoryRepository,
    private readonly fileRepository: CoverageFileRepository,
    private readonly coverageAnalyzer: CoverageAnalyzerDomainService,
  ) {}

  async execute(
    repositoryId: string,
    threshold: number = 80,
  ): Promise<CoverageFileSummaryDto[]> {
    this.logger.log(
      `Listing low coverage files for repository: ${repositoryId}`,
    );

    // Validate repository exists
    const repository = await this.repositoryRepository.findById(repositoryId);
    if (!repository) {
      throw new NotFoundException(`Repository ${repositoryId} not found`);
    }

    // Fetch all files for repository
    const files = await this.fileRepository.findByRepositoryId(repositoryId);

    // Filter TypeScript files
    const tsFiles = this.coverageAnalyzer.filterTypeScriptFiles(files);

    // Identify files needing improvement
    const lowCoverageFiles =
      this.coverageAnalyzer.identifyFilesNeedingImprovement(tsFiles, threshold);

    // Map to DTOs
    return lowCoverageFiles.map((file) => ({
      id: file.id,
      filePath: file.filePath,
      coveragePercentage: file.coveragePercentage,
      status: file.getCoverageStatus(threshold),
    }));
  }
}
