interface CodeLegendProps {
  repositoryName: string;
  filePath: string;
}

export function CodeLegend({ repositoryName, filePath }: CodeLegendProps) {
  return (
    <div className="mt-4 flex items-center gap-4 text-xs">
      <div className="flex items-center gap-2">
        <div className="w-3 h-3 bg-green-500/50 rounded" />
        <span className="text-slate-400">Covered</span>
      </div>
      <div className="flex items-center gap-2">
        <div className="w-3 h-3 bg-red-500/50 rounded" />
        <span className="text-slate-400">Uncovered</span>
      </div>
      <div className="ml-auto text-slate-500">
        {repositoryName} • {filePath}
      </div>
    </div>
  );
}
