interface CodeLineProps {
  lineNumber: number;
  code: string;
  coverage: 'covered' | 'uncovered' | undefined;
}

export function CodeLine({ lineNumber, code, coverage }: CodeLineProps) {
  const isCovered = coverage === 'covered';
  const isUncovered = coverage === 'uncovered';

  return (
    <tr
      className={`${
        isUncovered
          ? 'bg-red-900/20 hover:bg-red-900/30'
          : isCovered
          ? 'bg-green-900/10 hover:bg-green-900/20'
          : 'hover:bg-slate-800/50'
      } transition-colors`}
    >
      {/* Line Number */}
      <td
        className={`px-4 py-1 text-right select-none border-r ${
          isUncovered
            ? 'bg-red-900/30 text-red-300 border-red-700/50'
            : isCovered
            ? 'bg-green-900/20 text-green-400 border-green-700/50'
            : 'bg-slate-800/50 text-slate-500 border-slate-700'
        }`}
        style={{ width: '60px' }}
      >
        {lineNumber}
      </td>

      {/* Coverage Indicator */}
      <td
        className={`px-2 border-r ${
          isUncovered
            ? 'bg-red-500/50 border-red-700/50'
            : isCovered
            ? 'bg-green-500/50 border-green-700/50'
            : 'bg-slate-700/30 border-slate-700'
        }`}
        style={{ width: '4px' }}
      />

      {/* Code */}
      <td className="px-4 py-1 text-slate-200">
        <pre className="whitespace-pre">{code || ' '}</pre>
      </td>
    </tr>
  );
}
