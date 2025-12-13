import { useQuery } from '@tanstack/react-query';
import { ApiService } from '../services/api';

export function useRepositories() {
  return useQuery({
    queryKey: ['repositories'],
    queryFn: () => ApiService.getRepositories(),
  });
}
