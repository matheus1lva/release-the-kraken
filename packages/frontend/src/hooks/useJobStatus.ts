import { useQuery } from '@tanstack/react-query';
import { ApiService } from '../services/api';

export function useJobStatus(jobId: string, enabled = true) {
  return useQuery({
    queryKey: ['jobs', jobId],
    queryFn: () => ApiService.getJobStatus(jobId),
    enabled,
    refetchInterval: (query) => {
      // Poll every 2 seconds if job is active
      const job = query.state.data;
      if (job && (job.status === 'RUNNING' || job.status === 'PENDING')) {
        return 2000;
      }
      return false; // Don't refetch if completed
    },
  });
}
