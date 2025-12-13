import { Spinner } from './ui';

export function LoadingScreen() {
  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center">
      <div className="text-center">
        <Spinner size="lg" className="mx-auto" />
        <p className="mt-4 text-slate-300 font-medium">Loading dashboard...</p>
      </div>
    </div>
  );
}
