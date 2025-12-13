import type { CoverageFile } from '../../services/api';

interface FileSummaryProps {
  files: CoverageFile[];
}

export function FileSummary({ files }: FileSummaryProps) {
  const goodCoverageCount = files.filter((f) => !f.belowThreshold).length;
  const needsImprovementCount = files.filter((f) => f.belowThreshold).length;

  return (
    <div className="bg-slate-800 rounded-lg p-4 border border-slate-700">
      <div className="grid grid-cols-3 gap-4 text-center">
        <div>
          <p className="text-2xl font-bold text-slate-100">{files.length}</p>
          <p className="text-sm text-slate-400">Total Files</p>
        </div>
        <div>
          <p className="text-2xl font-bold text-green-400">{goodCoverageCount}</p>
          <p className="text-sm text-slate-400">Good Coverage</p>
        </div>
        <div>
          <p className="text-2xl font-bold text-amber-400">{needsImprovementCount}</p>
          <p className="text-sm text-slate-400">Needs Improvement</p>
        </div>
      </div>
    </div>
  );
}
