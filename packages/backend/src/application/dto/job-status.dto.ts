/**
 * Response DTO for job status
 */
export class JobStatusResponseDto {
  id: string;
  status: string;
  fileId: string;
  filePath?: string;
  repositoryId: string;
  progress: number;
  prUrl?: string;
  error?: string;
  createdAt: Date;
  startedAt?: Date;
  completedAt?: Date;
  duration?: number | null;
}

/**
 * Response DTO for listing jobs
 */
export class ListJobsResponseDto {
  jobs: JobStatusResponseDto[];
  total: number;
}
