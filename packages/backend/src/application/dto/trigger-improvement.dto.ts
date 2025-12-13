import { IsString, IsNotEmpty } from 'class-validator';

/**
 * DTO for triggering coverage improvement (API request)
 * Note: githubToken comes from GITHUB_TOKEN environment variable
 * Either fileId OR repositoryId must be provided
 */
export class TriggerImprovementDto {
  @IsString()
  fileId?: string;

  @IsString()
  repositoryId?: string;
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
 * Response DTO for improvement trigger
 */
export class TriggerImprovementResponseDto {
  jobId: string;
  fileId: string;
  filePath: string;
  status: string;
  message: string;
}
