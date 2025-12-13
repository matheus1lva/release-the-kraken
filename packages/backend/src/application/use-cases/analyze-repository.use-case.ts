import { Injectable, Logger } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { Repository } from '../../domain/entities/repository.entity';
import { CoverageFile } from '../../domain/entities/coverage-file.entity';
import { RepositoryRepository } from '../../infrastructure/database/repositories/repository.repository';
import { CoverageFileRepository } from '../../infrastructure/database/repositories/coverage-file.repository';
import { GitHubService } from '../../infrastructure/github/github.service';
import { TestRunnerService } from '../../infrastructure/test-runner/test-runner.service';
import {
  AnalyzeRepositoryWithTokenDto,
  AnalyzeRepositoryResponseDto,
} from '../dto/analyze-repository.dto';

/**
 * Use Case: Analyze Repository Coverage
 *
 * APPROACH:
 * 1. Clone repository to temp directory (using hash-based path)
 * 2. Run tests with c8 coverage (isolated subprocess)
 * 3. Parse coverage-final.json (real coverage data)
 * 4. Filter to TypeScript files only
 * 5. Save to database
 * 6. Cleanup temp directory
 *
 * RETURNS ERROR if test execution fails (no fallback)
 */
@Injectable()
export class AnalyzeRepositoryUseCase {
  private readonly logger = new Logger(AnalyzeRepositoryUseCase.name);

  constructor(
    private readonly repositoryRepository: RepositoryRepository,
    private readonly coverageFileRepository: CoverageFileRepository,
    private readonly githubService: GitHubService,
    private readonly testRunner: TestRunnerService,
  ) {}

  async execute(
    dto: AnalyzeRepositoryWithTokenDto,
  ): Promise<AnalyzeRepositoryResponseDto> {
    this.logger.log(`Analyzing repository: ${dto.repoUrl}`);

    let tempRepoPath: string | null = null;

    try {
      // 1. Parse GitHub URL
      const repoData = Repository.fromUrl(dto.repoUrl);
      const repositoryId = Repository.generateId(repoData.owner, repoData.name);

      // 2. Fetch actual default branch from GitHub API
      this.logger.log(`Fetching repository info from GitHub API...`);
      const defaultBranch = await this.githubService.getDefaultBranch(
        repoData.owner,
        repoData.name,
        dto.githubToken,
      );
      this.logger.log(`Default branch: ${defaultBranch}`);

      // 3. Create Repository domain entity with actual default branch
      const repository = new Repository(
        repositoryId,
        repoData.url,
        repoData.owner,
        repoData.name,
        defaultBranch,
      );

      // 2. Validate repository
      if (!repository.isValidForAnalysis()) {
        throw new Error('Invalid repository URL');
      }

      // 3. Check if repository already analyzed (using deterministic hash ID)
      const existing = await this.repositoryRepository.findById(repositoryId);
      if (existing) {
        this.logger.log(
          `Repository already analyzed: ${repositoryId} (${repository.getFullName()})`,
        );
        // Delete old coverage files for re-analysis
        await this.coverageFileRepository.deleteByRepositoryId(repositoryId);
      }

      // 4. Clone repository for analysis (using hash-based directory)
      this.logger.log(
        `Cloning ${repository.owner}/${repository.name} for analysis...`,
      );
      tempRepoPath = await this.githubService.cloneRepository(
        repository.owner,
        repository.name,
        dto.githubToken,
        undefined, // Let Git detect default branch automatically
        repositoryId, // Use hash as directory name
      );
      this.logger.log(
        `Repository cloned to ${tempRepoPath} (ID: ${repositoryId})`,
      );

      // 5. Run tests with c8 to get real coverage
      this.logger.log('Running tests with c8 coverage...');

      const coverageResult = await this.testRunner.runTestsWithCoverage(
        tempRepoPath,
        {
          timeout: 600000, // 10 minutes
          maxMemory: 512, // 512MB
          noNetwork: true, // Disable network
        },
      );

      // If test execution failed, throw error (no fallback)
      if (!coverageResult.success) {
        throw new Error(
          `Test execution failed: ${coverageResult.reason} - ${coverageResult.error}`,
        );
      }

      // Create CoverageFile entities from real coverage data
      const coverageFiles = coverageResult.files!.map((data) => {
        return new CoverageFile(
          uuidv4(),
          data.filePath,
          data.coveragePercentage,
          data.uncoveredLines,
          repository.id,
          data.totalStatements,
          data.coveredStatements,
        );
      });

      const analysisMethod = 'test_execution';
      const accuracy = 'high';

      this.logger.log(
        `Successfully analyzed ${coverageFiles.length} TypeScript files with real coverage`,
      );

      // 6. Identify files needing improvement (< 80% coverage)
      const lowCoverageFiles = coverageFiles.filter(
        (file) => file.coveragePercentage < 80,
      );

      // 7. Save to database
      await this.repositoryRepository.save(repository);
      await this.coverageFileRepository.saveAll(coverageFiles);

      this.logger.log(
        `Analysis complete. ${lowCoverageFiles.length} files need improvement`,
      );

      // 8. Map to response DTO
      return {
        repositoryId: repository.id,
        owner: repository.owner,
        name: repository.name,
        totalFiles: coverageFiles.length,
        lowCoverageFilesCount: lowCoverageFiles.length,
        lowCoverageFiles: lowCoverageFiles.map((file) => ({
          id: file.id,
          filePath: file.filePath,
          coveragePercentage: file.coveragePercentage,
          status: file.getCoverageStatus(80),
        })),
        analysisMethod,
        accuracy,
        recommendation: this.buildRecommendation(),
      };
    } finally {
      // CRITICAL: Always cleanup temp directory
      if (tempRepoPath) {
        this.logger.log(`Cleaning up temp repository: ${tempRepoPath}`);
        await this.githubService.cleanup(tempRepoPath);
      }
    }
  }

  /**
   * Builds recommendation message
   */
  private buildRecommendation(): string {
    return 'Analysis based on running tests with c8 coverage. Coverage percentages and uncovered line numbers are accurate.';
  }
}
