import { useQuery } from '@tanstack/react-query';
import { ApiService } from '../services/api';

export function useDashboardStats() {
  return useQuery({
    queryKey: ['dashboard', 'stats'],
    queryFn: () => ApiService.getDashboardStats(),
  });
}
