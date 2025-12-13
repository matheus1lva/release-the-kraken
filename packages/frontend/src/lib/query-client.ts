import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5000, // Data is fresh for 5 seconds
      refetchInterval: 5000, // Auto-refetch every 5 seconds
      refetchOnWindowFocus: true,
      retry: 2,
    },
  },
});
