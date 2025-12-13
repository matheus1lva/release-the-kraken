import type { Repository } from '../../services/api';
import { Card, CardHeader, CardTitle, CardContent } from '../ui';
import { RepositoryCard } from './RepositoryCard';

interface RepositoryListProps {
  repositories: Repository[];
  onRepositoryClick?: (repository: Repository) => void;
  selectedRepositoryId?: string | null;
}

export function RepositoryList({
  repositories,
  onRepositoryClick,
  selectedRepositoryId,
}: RepositoryListProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Repositories</CardTitle>
      </CardHeader>
      <CardContent className="divide-y divide-slate-700 max-h-[500px] overflow-y-auto">
        {repositories.length === 0 ? (
          <div className="px-4 py-12 text-center text-slate-400">
            No repositories analyzed yet
          </div>
        ) : (
          repositories.map((repo) => (
            <RepositoryCard
              key={repo.id}
              repository={repo}
              onClick={() => onRepositoryClick?.(repo)}
              isSelected={selectedRepositoryId === repo.id}
            />
          ))
        )}
      </CardContent>
    </Card>
  );
}
