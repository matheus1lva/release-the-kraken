import { IsString, IsNotEmpty, IsArray, IsOptional } from 'class-validator';

/**
 * DTO for triggering coverage improvement (API request)
 * Triggers improvement for all low-coverage files in a repository
 */
export class TriggerImprovementDto {
  @IsString()
  @IsNotEmpty()
  repositoryId: string;

  /**
   * Optional: specific file IDs to improve
   * If not provided, all low-coverage files will be improved
   */
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  fileIds?: string[];
}

/**
 * Internal DTO with GitHub token (used by use case)
 */
export class TriggerImprovementWithTokenDto extends TriggerImprovementDto {
  @IsString()
  @IsNotEmpty()
  githubToken: string;
}

/**
 * File info in job response
 */
export interface JobFileInfo {
  id: string;
  filePath: string;
  coveragePercentage: number;
}

/**
 * Response DTO for improvement trigger
 */
export class TriggerImprovementResponseDto {
  jobId: string;
  repositoryId: string;
  repositoryName: string;
  status: string;
  totalFiles: number;
  files: JobFileInfo[];
  message: string;
}
