import { useQuery } from '@tanstack/react-query';
import { ApiService } from '../services/api';

export function useRecentJobs() {
  return useQuery({
    queryKey: ['jobs', 'recent'],
    queryFn: () => ApiService.getRecentJobs(),
  });
}
