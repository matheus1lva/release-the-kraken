import { Badge } from '../ui';

interface CoverageHeaderProps {
  coveragePercentage: number;
  coveredLines: number;
  totalLines: number;
  uncoveredLinesCount: number;
}

export function CoverageHeader({
  coveragePercentage,
  coveredLines,
  totalLines,
  uncoveredLinesCount,
}: CoverageHeaderProps) {
  return (
    <div className="bg-slate-800 rounded-lg p-4 border border-slate-700 mb-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div>
            <p className="text-xs text-slate-400">Coverage</p>
            <p
              className={`text-2xl font-bold ${
                coveragePercentage >= 80 ? 'text-green-400' : 'text-amber-400'
              }`}
            >
              {coveragePercentage.toFixed(1)}%
            </p>
          </div>
          <div className="h-12 w-px bg-slate-700" />
          <div>
            <p className="text-xs text-slate-400">Lines</p>
            <p className="text-lg font-semibold text-slate-200">
              {coveredLines} / {totalLines}
            </p>
          </div>
          <div className="h-12 w-px bg-slate-700" />
          <div>
            <p className="text-xs text-slate-400">Uncovered</p>
            <p className="text-lg font-semibold text-amber-400">{uncoveredLinesCount}</p>
          </div>
        </div>
        {coveragePercentage < 80 && <Badge variant="warning">Low Coverage</Badge>}
      </div>
    </div>
  );
}
