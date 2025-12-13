import { CodeLine } from './CodeLine';

interface CodeTableProps {
  content: string[];
  coverageMap: Record<number, 'covered' | 'uncovered'>;
}

export function CodeTable({ content, coverageMap }: CodeTableProps) {
  return (
    <div className="bg-slate-950 rounded-lg border border-slate-700 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full font-mono text-sm">
          <tbody>
            {content.map((line, index) => {
              const lineNumber = index + 1;
              const coverage = coverageMap[lineNumber];

              return (
                <CodeLine
                  key={lineNumber}
                  lineNumber={lineNumber}
                  code={line}
                  coverage={coverage}
                />
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
