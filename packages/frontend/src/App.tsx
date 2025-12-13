import { useState } from 'react';
import { useDashboardStats, useRepositories, useRecentJobs } from './hooks';
import { LoadingScreen } from './components/LoadingScreen';
import { ErrorScreen } from './components/ErrorScreen';
import {
  DashboardHeader,
  StatsGrid,
  RepositoryList,
  JobList,
  FileListModal,
} from './components/dashboard';
import type { Repository } from './services/api';

function App() {
  const [selectedRepository, setSelectedRepository] = useState<Repository | null>(null);

  const {
    data: stats,
    isLoading: statsLoading,
    error: statsError,
    refetch: refetchStats,
  } = useDashboardStats();

  const {
    data: repositories = [],
    isLoading: reposLoading,
    error: reposError,
  } = useRepositories();

  const {
    data: jobs = [],
    isLoading: jobsLoading,
    error: jobsError,
  } = useRecentJobs();

  // Determine overall loading state
  const isLoading = statsLoading || reposLoading || jobsLoading;

  // Get first error if any
  const error = statsError || reposError || jobsError;

  if (isLoading) {
    return <LoadingScreen />;
  }

  if (error) {
    return <ErrorScreen error={error as Error} onRetry={refetchStats} />;
  }

  return (
    <div className="min-h-screen bg-slate-950">
      <DashboardHeader />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats Section */}
        {stats && <StatsGrid stats={stats} />}

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Repositories */}
          <div className="lg:col-span-1">
            <RepositoryList
              repositories={repositories}
              onRepositoryClick={setSelectedRepository}
              selectedRepositoryId={selectedRepository?.id}
            />
          </div>

          {/* Jobs */}
          <div className="lg:col-span-2">
            <JobList jobs={jobs} />
          </div>
        </div>
      </main>

      {/* File List Modal */}
      <FileListModal
        repositoryId={selectedRepository?.id || null}
        repositoryName={selectedRepository?.name || null}
        isOpen={!!selectedRepository}
        onClose={() => setSelectedRepository(null)}
      />
    </div>
  );
}

export default App;
