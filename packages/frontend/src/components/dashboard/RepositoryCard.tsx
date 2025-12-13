import type { Repository } from '../../services/api';
import { ProgressBar } from '../ui';

interface RepositoryCardProps {
  repository: Repository;
  onClick?: () => void;
  isSelected?: boolean;
}

export function RepositoryCard({ repository, onClick, isSelected = false }: RepositoryCardProps) {
  const { name, totalFiles, lowCoverageFiles, averageCoverage } = repository;

  return (
    <button
      onClick={onClick}
      className={`w-full text-left px-5 py-4 hover:bg-slate-700/30 transition-all duration-200 ${
        isSelected ? 'bg-slate-700/50' : ''
      }`}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-semibold text-slate-100">{name}</span>
            {onClick && (
              <svg
                className="w-4 h-4 text-slate-500"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 5l7 7-7 7"
                />
              </svg>
            )}
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span className="flex items-center gap-1">
              <span className="text-slate-500">📄</span> {totalFiles} files
            </span>
            <span
              className={`flex items-center gap-1 font-medium ${
                lowCoverageFiles > 0 ? 'text-amber-400' : 'text-green-400'
              }`}
            >
              <span>⚠️</span> {lowCoverageFiles} low
            </span>
          </div>
        </div>
      </div>

      <div>
        <ProgressBar
          value={averageCoverage}
          variant={averageCoverage >= 80 ? 'success' : 'warning'}
          showLabel
        />
        <div className="text-xs text-slate-500 mt-1">Test Coverage</div>
      </div>
    </button>
  );
}
