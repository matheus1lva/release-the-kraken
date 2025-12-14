/**
 * File info in job response
 */
export interface JobFileInfo {
  id: string;
  filePath: string;
  coveragePercentage: number;
}

/**
 * Response DTO for job status
 */
export class JobStatusResponseDto {
  id: string;
  status: string;
  repositoryId: string;
  repositoryName?: string;
  
  /**
   * File IDs in this job
   */
  fileIds: string[];
  
  /**
   * Detailed file info (when requested)
   */
  files?: JobFileInfo[];
  
  /**
   * Total number of files in job
   */
  totalFiles: number;
  
  /**
   * Number of files processed so far
   */
  processedFiles: number;
  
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
