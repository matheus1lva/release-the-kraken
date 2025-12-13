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

export interface Job {
  id: string;
  status: string;
  fileId: string;
  filePath?: string;
  repositoryId: string;
  progress: number;
  prUrl?: string;
  error?: string;
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
  duration?: number;
}

export interface TriggerImprovementResponse {
  jobId: string;
  fileId: string;
  filePath: string;
  status: string;
  message: string;
}
