import type { Job } from '../types';

export type JobStatus = 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED';

export function getStatusVariant(
  status: JobStatus
): 'default' | 'success' | 'warning' | 'error' | 'info' {
  const variantMap: Record<JobStatus, 'default' | 'success' | 'warning' | 'error' | 'info'> = {
    PENDING: 'default',
    RUNNING: 'info',
    COMPLETED: 'success',
    FAILED: 'error',
  };

  return variantMap[status] || 'default';
}

export function isJobActive(job: Job): boolean {
  return job.status === 'RUNNING' || job.status === 'PENDING';
}
