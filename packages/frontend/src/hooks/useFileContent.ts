import { useQuery } from '@tanstack/react-query';
import { ApiService } from '../services/api';

export interface FileContent {
  fileId: string;
  filePath: string;
  repositoryName: string;
  coveragePercentage: number;
  totalLines: number;
  coveredLines: number;
  uncoveredLines: number[];
  content: string[];
  coverageMap: Record<number, 'covered' | 'uncovered'>;
}

export function useFileContent(fileId: string | null, enabled = true) {
  return useQuery({
    queryKey: ['files', fileId, 'content'],
    queryFn: () => ApiService.getFileContent(fileId!),
    enabled: enabled && !!fileId,
    staleTime: 60000, // File content doesn't change often, cache for 1 minute
  });
}
