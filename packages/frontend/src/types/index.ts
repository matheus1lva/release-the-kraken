export interface CoverageFile {
  id: string;
  filePath: string;
  coveragePercentage: number;
  status: string;
}

export interface AnalyzeResponse {
  repositoryId: string;
  owner: string;
  name: string;
  totalFiles: number;
  lowCoverageFilesCount: number;
  lowCoverageFiles: CoverageFile[];
}

/**
 * Job represents an improvement job that processes multiple files
 * and creates a single PR with all test improvements
 */
export interface Job {
  id: string;
  status: string;
  repositoryId: string;
  repositoryName?: string;
  
  /**
   * Total number of files in this job
   */
  totalFiles: number;
  
  /**
   * Number of files processed so far
   */
  processedFiles: number;
  
  /**
   * File count (same as totalFiles, for backwards compatibility)
   */
  fileCount: number;
  
  /**
   * First few file paths for display purposes
   */
  filePaths: string[];
  
  progress: number;
  pullRequestUrl?: string;
  prUrl?: string;
  error?: string;
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
  duration?: number | null;
}

/**
 * File info returned with job response
 */
export interface JobFileInfo {
  id: string;
  filePath: string;
  coveragePercentage: number;
}

/**
 * Response when triggering improvement for a repository
 */
export interface TriggerImprovementResponse {
  jobId: string;
  repositoryId: string;
  repositoryName: string;
  status: string;
  totalFiles: number;
  files: JobFileInfo[];
  message: string;
}
