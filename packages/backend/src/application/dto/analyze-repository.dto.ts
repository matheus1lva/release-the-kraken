import { IsString, IsUrl, IsNotEmpty, IsOptional } from 'class-validator';

/**
 * DTO for analyzing a repository (API request)
 * Note: githubToken comes from GITHUB_TOKEN environment variable
 */
export class AnalyzeRepositoryDto {
  @IsUrl()
  @IsNotEmpty()
  repoUrl: string;

  @IsOptional()
  @IsString()
  branch?: string = 'main';
}

/**
 * Internal DTO with GitHub token (used by use case)
 */
export class AnalyzeRepositoryWithTokenDto extends AnalyzeRepositoryDto {
  @IsString()
  @IsNotEmpty()
  githubToken: string;
}

/**
 * Response DTO for repository analysis
 */
export class AnalyzeRepositoryResponseDto {
  repositoryId: string;
  owner: string;
  name: string;
  totalFiles: number;
  lowCoverageFilesCount: number;
  lowCoverageFiles: CoverageFileSummaryDto[];
  analysisMethod: 'test_execution';
  accuracy: 'high';
  recommendation: string;
}

export class CoverageFileSummaryDto {
  id: string;
  filePath: string;
  coveragePercentage: number;
  status: string;
}
