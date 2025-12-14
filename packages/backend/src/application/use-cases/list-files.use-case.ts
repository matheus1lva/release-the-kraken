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

    const repository = await this.repositoryRepository.findById(repositoryId);
    if (!repository) {
      throw new NotFoundException(`Repository ${repositoryId} not found`);
    }

    const files = await this.fileRepository.findByRepositoryId(repositoryId);
    const tsFiles = this.coverageAnalyzer.filterTypeScriptFiles(files);
    const lowCoverageFiles =
      this.coverageAnalyzer.identifyFilesNeedingImprovement(tsFiles, threshold);

    return lowCoverageFiles.map((file) => ({
      id: file.id,
      filePath: file.filePath,
      coveragePercentage: file.coveragePercentage,
      status: file.getCoverageStatus(threshold),
    }));
  }
}
