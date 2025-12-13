export function DashboardHeader() {
  return (
    <header className="bg-slate-900 border-b border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-blue-400">TS Coverage Improver</h1>
            <p className="text-sm text-slate-400 mt-1 font-medium">
              Monitor test coverage improvements in real-time
            </p>
          </div>
          <div className="flex items-center gap-2 bg-green-900/30 px-3 py-1.5 rounded-full border border-green-700">
            <div className="h-2 w-2 bg-green-400 rounded-full animate-pulse" />
            <span className="text-sm text-green-400 font-medium">Live</span>
          </div>
        </div>
      </div>
    </header>
  );
}
