import type { CoverageFile } from '../../services/api';
import { Badge, ProgressBar } from '../ui';

interface FileItemProps {
  file: CoverageFile;
  onClick: () => void;
}

export function FileItem({ file, onClick }: FileItemProps) {
  const coverage = file.coveragePercentage;
  const isBelowThreshold = file.belowThreshold;

  return (
    <button
      onClick={onClick}
      className="w-full text-left bg-slate-800 rounded-lg p-4 border border-slate-700 hover:border-slate-600 hover:shadow-lg transition-all cursor-pointer group"
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-sm font-mono text-slate-200 truncate group-hover:text-blue-400 transition-colors">
              {file.filePath}
            </span>
            {isBelowThreshold && (
              <Badge variant="warning" className="flex-shrink-0">
                Low Coverage
              </Badge>
            )}
            <svg
              className="w-4 h-4 text-slate-500 group-hover:text-blue-400 transition-colors flex-shrink-0"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
              />
            </svg>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-400">
            <span>
              {file.coveredLines} / {file.totalLines} lines covered
            </span>
            {file.uncoveredLines.length > 0 && (
              <span className="text-amber-400">
                {file.uncoveredLines.length} uncovered lines
              </span>
            )}
          </div>
        </div>
        <div className="ml-4 text-right flex-shrink-0">
          <div
            className={`text-2xl font-bold ${
              isBelowThreshold ? 'text-amber-400' : 'text-green-400'
            }`}
          >
            {coverage.toFixed(1)}%
          </div>
        </div>
      </div>

      <ProgressBar
        value={coverage}
        variant={coverage >= 80 ? 'success' : 'warning'}
        size="sm"
      />

      {/* Uncovered Lines */}
      {file.uncoveredLines.length > 0 && (
        <details className="mt-3">
          <summary className="text-xs text-slate-400 cursor-pointer hover:text-slate-300 select-none">
            Show uncovered lines ({file.uncoveredLines.length})
          </summary>
          <div className="mt-2 p-2 bg-slate-900 rounded border border-slate-700">
            <div className="flex flex-wrap gap-1">
              {file.uncoveredLines.slice(0, 20).map((line) => (
                <span
                  key={line}
                  className="px-1.5 py-0.5 bg-amber-900/30 text-amber-300 text-xs font-mono rounded"
                >
                  {line}
                </span>
              ))}
              {file.uncoveredLines.length > 20 && (
                <span className="px-1.5 py-0.5 text-slate-500 text-xs">
                  +{file.uncoveredLines.length - 20} more
                </span>
              )}
            </div>
          </div>
        </details>
      )}
    </button>
  );
}
