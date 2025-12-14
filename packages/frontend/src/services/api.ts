import type { AnalyzeResponse, Job, TriggerImprovementResponse } from '../types';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

// Dashboard-specific types
export interface DashboardStats {
  totalRepositories: number;
  totalJobs: number;
  pendingJobs: number;
  runningJobs: number;
  completedJobs: number;
  failedJobs: number;
}

export interface Repository {
  id: string;
  name: string;
  owner: string;
  repo: string;
  url: string;
  defaultBranch: string;
  totalFiles: number;
  lowCoverageFiles: number;
  averageCoverage: number;
}

export interface CoverageFile {
  id: string;
  filePath: string;
  coveragePercentage: number;
  uncoveredLines: number[];
  totalLines: number;
  coveredLines: number;
  belowThreshold: boolean;
}

export class ApiService {
  /**
   * Analyzes a repository's test coverage
   */
  static async analyzeRepository(
    repoUrl: string,
    githubToken: string,
  ): Promise<AnalyzeResponse> {
    const response = await fetch(`${API_BASE_URL}/api/coverage/analyze`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ repoUrl, githubToken }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || 'Failed to analyze repository');
    }

    return response.json();
  }

  /**
   * Triggers coverage improvement for a repository
   * Creates a single job that processes all low-coverage files
   * 
   * @param repositoryId - The repository to improve
   * @param fileIds - Optional: specific file IDs to improve. If not provided, all low-coverage files will be improved
   */
  static async triggerImprovement(
    repositoryId: string,
    fileIds?: string[],
  ): Promise<TriggerImprovementResponse> {
    const body: { repositoryId: string; fileIds?: string[] } = { repositoryId };
    if (fileIds && fileIds.length > 0) {
      body.fileIds = fileIds;
    }

    const response = await fetch(`${API_BASE_URL}/api/jobs/improve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || 'Failed to trigger improvement');
    }

    return response.json();
  }

  /**
   * Gets job status
   */
  static async getJobStatus(jobId: string): Promise<Job> {
    const response = await fetch(`${API_BASE_URL}/api/jobs/${jobId}`);

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || 'Failed to fetch job status');
    }

    return response.json();
  }

  /**
   * Lists all jobs
   */
  static async listJobs(): Promise<{ jobs: Job[]; total: number }> {
    const response = await fetch(`${API_BASE_URL}/api/jobs`);

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || 'Failed to fetch jobs');
    }

    return response.json();
  }

  // Dashboard endpoints
  static async getDashboardStats(): Promise<DashboardStats> {
    const response = await fetch(`${API_BASE_URL}/api/dashboard/stats`);
    if (!response.ok) throw new Error('Failed to fetch stats');
    return response.json();
  }

  static async getRepositories(): Promise<Repository[]> {
    const response = await fetch(`${API_BASE_URL}/api/dashboard/repositories`);
    if (!response.ok) throw new Error('Failed to fetch repositories');
    return response.json();
  }

  static async getRepositoryFiles(repositoryId: string): Promise<CoverageFile[]> {
    const response = await fetch(
      `${API_BASE_URL}/api/dashboard/repositories/${repositoryId}/files?id=${repositoryId}`,
    );
    if (!response.ok) throw new Error('Failed to fetch repository files');
    return response.json();
  }

  static async getRecentJobs(): Promise<Job[]> {
    const response = await fetch(`${API_BASE_URL}/api/dashboard/jobs/recent`);
    if (!response.ok) throw new Error('Failed to fetch recent jobs');
    return response.json();
  }

  static async getActiveJobs(): Promise<Job[]> {
    const response = await fetch(`${API_BASE_URL}/api/dashboard/jobs/active`);
    if (!response.ok) throw new Error('Failed to fetch active jobs');
    return response.json();
  }

  static async getFileContent(fileId: string) {
    const response = await fetch(`${API_BASE_URL}/api/dashboard/files/${fileId}/content`);
    if (!response.ok) throw new Error('Failed to fetch file content');
    return response.json();
  }
}
