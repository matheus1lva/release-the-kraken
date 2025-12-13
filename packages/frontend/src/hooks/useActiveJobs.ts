import { useQuery } from '@tanstack/react-query';
import { ApiService } from '../services/api';

export function useActiveJobs() {
  return useQuery({
    queryKey: ['jobs', 'active'],
    queryFn: () => ApiService.getActiveJobs(),
    refetchInterval: 2000, // Poll more frequently for active jobs
  });
}
