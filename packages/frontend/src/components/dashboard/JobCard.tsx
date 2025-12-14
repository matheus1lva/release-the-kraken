import type { Job } from '../../types';
import { Badge, ProgressBar } from '../ui';
import { formatRelativeTime, formatDuration } from '../../utils/date';
import { getStatusVariant, isJobActive } from '../../utils/status';

interface JobCardProps {
  job: Job;
}

export function JobCard({ job }: JobCardProps) {
  const statusVariant = getStatusVariant(job.status as any);
  const isActive = isJobActive(job);

  // Get display text for files
  const fileDisplayText = job.totalFiles === 1
    ? job.filePaths?.[0] || '1 file'
    : `${job.totalFiles} files`;
  
  const progressText = job.totalFiles > 1
    ? `${job.processedFiles}/${job.totalFiles} files processed`
    : null;

  return (
    <div className="px-5 py-4 hover:bg-slate-700/20 transition-all duration-200">
      <div className="flex items-start justify-between mb-2">
        <div className="flex-1 min-w-0">
          {/* Status and File Info */}
          <div className="flex items-center gap-2 mb-2">
            <Badge variant={statusVariant} animate={job.status === 'RUNNING'}>
              {job.status}
            </Badge>
            <span className="text-sm font-mono text-slate-300 truncate">
              {fileDisplayText}
            </span>
          </div>

          {/* Repository Name */}
          <div className="text-xs text-slate-500 mb-1">{job.repositoryName}</div>

          {/* File paths preview for multi-file jobs */}
          {job.totalFiles > 1 && job.filePaths && job.filePaths.length > 0 && (
            <div className="text-xs text-slate-400 mt-1 space-y-0.5">
              {job.filePaths.slice(0, 3).map((path, index) => (
                <div key={index} className="truncate font-mono">• {path}</div>
              ))}
              {job.totalFiles > 3 && (
                <div className="text-slate-500">...and {job.totalFiles - 3} more</div>
              )}
            </div>
          )}

          {/* Progress info for running jobs */}
          {isActive && progressText && (
            <div className="text-xs text-blue-400 mt-2">
              {progressText}
            </div>
          )}

          {/* Error Message */}
          {job.error && (
            <div className="text-xs text-red-400 mt-2 p-2 bg-red-900/20 rounded border border-red-700/30">
              {job.error}
            </div>
          )}

          {/* Pull Request Link */}
          {job.pullRequestUrl && (
            <a
              href={job.pullRequestUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 mt-2 font-medium transition-colors cursor-pointer"
            >
              <span>🔗</span> View Pull Request
            </a>
          )}
        </div>

        {/* Duration / Progress */}
        <div className="ml-4 text-right flex flex-col items-end">
          {isActive ? (
            <div className="text-base font-bold text-blue-400">{job.progress}%</div>
          ) : (
            <div className="text-xs text-slate-400 font-medium">{formatDuration(job.duration)}</div>
          )}
          <div className="text-xs text-slate-500 mt-1">{formatRelativeTime(job.createdAt)}</div>
        </div>
      </div>

      {/* Progress Bar for Active Jobs */}
      {isActive && (
        <div className="mt-3">
          <ProgressBar value={job.progress} variant="gradient" size="sm" />
        </div>
      )}
    </div>
  );
}
