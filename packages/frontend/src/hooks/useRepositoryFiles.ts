import { useQuery } from '@tanstack/react-query';
import { ApiService } from '../services/api';

export function useRepositoryFiles(repositoryId: string | null, enabled = true) {
  return useQuery({
    queryKey: ['repositories', repositoryId, 'files'],
    queryFn: () => ApiService.getRepositoryFiles(repositoryId!),
    enabled: enabled && !!repositoryId,
  });
}
