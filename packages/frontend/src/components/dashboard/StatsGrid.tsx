import type { DashboardStats } from '../../services/api';
import { StatsCard } from './StatsCard';

interface StatsGridProps {
  stats: DashboardStats;
}

export function StatsGrid({ stats }: StatsGridProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
      <StatsCard
        title="Repositories"
        value={stats.totalRepositories}
        icon="📦"
        gradient="from-blue-500 to-blue-600"
      />
      <StatsCard
        title="Total Jobs"
        value={stats.totalJobs}
        icon="⚡"
        gradient="from-purple-500 to-purple-600"
      />
      <StatsCard
        title="Active Jobs"
        value={stats.pendingJobs + stats.runningJobs}
        icon="🔄"
        gradient="from-amber-500 to-amber-600"
      />
      <StatsCard
        title="Completed"
        value={stats.completedJobs}
        icon="✓"
        gradient="from-green-500 to-green-600"
      />
    </div>
  );
}
