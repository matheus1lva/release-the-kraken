import {
  Controller,
  Get,
  Query,
  Param,
  BadRequestException,
} from '@nestjs/common';
import { RepositoryRepository } from '../../../infrastructure/database/repositories/repository.repository';
import { CoverageFileRepository } from '../../../infrastructure/database/repositories/coverage-file.repository';
import { ImprovementJobRepository } from '../../../infrastructure/database/repositories/improvement-job.repository';
import { GitHubService } from '../../../infrastructure/github/github.service';
import { ConfigService } from '@nestjs/config';
import { JobStatus } from '../../../domain/enums/job-status.enum';

/**
 * Dashboard Controller
 * Provides read-only endpoints for admin dashboard
 * No authentication required - just monitoring
 */
@Controller('api/dashboard')
export class DashboardController {
  constructor(
    private readonly repositoryRepository: RepositoryRepository,
    private readonly coverageFileRepository: CoverageFileRepository,
    private readonly jobRepository: ImprovementJobRepository,
    private readonly githubService: GitHubService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * GET /api/dashboard/stats
   * Overall statistics for the dashboard
   */
  @Get('stats')
  async getStats() {
    const repositories = await this.repositoryRepository.findAll();
    const allJobs = await this.jobRepository.findAll();

    const countByStatus = (status: JobStatus) =>
      allJobs.filter((j) => j.status === status).length;

    return {
      totalRepositories: repositories.length,
      totalJobs: allJobs.length,
      pendingJobs: countByStatus(JobStatus.PENDING),
      runningJobs: countByStatus(JobStatus.RUNNING),
      completedJobs: countByStatus(JobStatus.COMPLETED),
      failedJobs: countByStatus(JobStatus.FAILED),
    };
  }

  /**
   * GET /api/dashboard/repositories
   * List all analyzed repositories with their coverage summary
   */
  @Get('repositories')
  async getRepositories() {
    const repositories = await this.repositoryRepository.findAll();

    const result = await Promise.all(
      repositories.map(async (repo) => {
        const files = await this.coverageFileRepository.findByRepositoryId(
          repo.id,
        );
        const lowCoverageFiles = files.filter((f) => f.coveragePercentage < 80);

        return {
          id: repo.id,
          name: `${repo.owner}/${repo.name}`,
          owner: repo.owner,
          repo: repo.name,
          url: repo.url,
          defaultBranch: repo.defaultBranch,
          totalFiles: files.length,
          lowCoverageFiles: lowCoverageFiles.length,
          averageCoverage:
            files.length > 0
              ? files.reduce((sum, f) => sum + f.coveragePercentage, 0) /
                files.length
              : 0,
        };
      }),
    );

    return result;
  }

  /**
   * GET /api/dashboard/repositories/:id/files
   * Get files for a specific repository
   */
  @Get('repositories/:id/files')
  async getRepositoryFiles(@Query('id') repositoryId: string) {
    const files =
      await this.coverageFileRepository.findByRepositoryId(repositoryId);

    return files.map((file) => ({
      id: file.id,
      filePath: file.filePath,
      coveragePercentage: file.coveragePercentage,
      uncoveredLines: file.uncoveredLines,
      totalLines: file.totalLines,
      coveredLines: file.coveredLines,
      belowThreshold: file.coveragePercentage < 80,
    }));
  }

  /**
   * GET /api/dashboard/jobs
   * List all jobs with optional filters
   */
  @Get('jobs')
  async getJobs(
    @Query('status') status?: string,
    @Query('repositoryId') repositoryId?: string,
    @Query('limit') limit?: string,
  ) {
    let jobs = await this.jobRepository.findAll();

    if (status) {
      const statusEnum = status.toUpperCase() as JobStatus;
      jobs = jobs.filter((j) => j.status === statusEnum);
    }

    // Filter by repository
    if (repositoryId) {
      jobs = jobs.filter((j) => j.repositoryId === repositoryId);
    }

    // Limit results
    const limitNum = limit ? parseInt(limit, 10) : 100;
    jobs = jobs.slice(0, limitNum);

    // Enrich with repository and file info
    const result = await Promise.all(
      jobs.map(async (job) => {
        const repository = await this.repositoryRepository.findById(
          job.repositoryId,
        );

        // Get file paths for display (first few files)
        const filePaths: string[] = [];
        for (const fileId of job.fileIds.slice(0, 3)) {
          const file = await this.coverageFileRepository.findById(fileId);
          if (file) {
            filePaths.push(file.filePath);
          }
        }

        return {
          id: job.id,
          status: job.status,
          progress: job.progress,
          totalFiles: job.totalFiles,
          processedFiles: job.processedFiles,
          filePaths, // First few file paths for display
          fileCount: job.totalFiles,
          repositoryName: repository
            ? `${repository.owner}/${repository.name}`
            : 'Unknown',
          repositoryId: job.repositoryId,
          pullRequestUrl: job.prUrl,
          error: job.error,
          createdAt: job.createdAt,
          startedAt: job.startedAt,
          completedAt: job.completedAt,
          duration:
            job.completedAt && job.startedAt
              ? Math.round(
                  (job.completedAt.getTime() - job.startedAt.getTime()) / 1000,
                )
              : null,
        };
      }),
    );

    // Sort by creation date (newest first)
    return result.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  /**
   * GET /api/dashboard/jobs/recent
   * Get recent jobs (last 20)
   */
  @Get('jobs/recent')
  async getRecentJobs() {
    return this.getJobs(undefined, undefined, '20');
  }

  /**
   * GET /api/dashboard/jobs/active
   * Get active jobs (PENDING or RUNNING)
   */
  @Get('jobs/active')
  async getActiveJobs() {
    const allJobs = await this.getJobs();
    return allJobs.filter(
      (j) => j.status === JobStatus.PENDING || j.status === JobStatus.RUNNING,
    );
  }

  /**
   * GET /api/dashboard/files/:fileId/content
   * Get source code content for a specific file with coverage info
   */
  @Get('files/:fileId/content')
  async getFileContent(@Param('fileId') fileId: string) {
    // Get file metadata
    const file = await this.coverageFileRepository.findById(fileId);
    if (!file) {
      throw new BadRequestException('File not found');
    }

    // Get repository info
    const repository = await this.repositoryRepository.findById(
      file.repositoryId,
    );
    if (!repository) {
      throw new BadRequestException('Repository not found');
    }

    // Get GitHub token
    const githubToken = this.configService.get<string>('GITHUB_TOKEN');
    if (!githubToken) {
      throw new BadRequestException('GitHub token not configured');
    }

    // Fetch file content from GitHub
    try {
      const content = await this.githubService.getFileContent(
        repository.owner,
        repository.name,
        file.filePath,
        githubToken,
        repository.defaultBranch,
      );

      // Split into lines
      const lines = content.split('\n');

      // Build coverage map
      const coverageMap: Record<number, 'covered' | 'uncovered'> = {};

      // Mark all lines as covered by default
      for (let i = 1; i <= lines.length; i++) {
        coverageMap[i] = 'covered';
      }

      // Mark uncovered lines
      file.uncoveredLines.forEach((lineNum) => {
        coverageMap[lineNum] = 'uncovered';
      });

      return {
        fileId: file.id,
        filePath: file.filePath,
        repositoryName: `${repository.owner}/${repository.name}`,
        coveragePercentage: file.coveragePercentage,
        totalLines: file.totalLines,
        coveredLines: file.coveredLines,
        uncoveredLines: file.uncoveredLines,
        content: lines,
        coverageMap,
      };
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      throw new BadRequestException(
        `Failed to fetch file content: ${errorMessage}`,
      );
    }
  }
}
