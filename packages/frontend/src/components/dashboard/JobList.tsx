import type { Job } from '../../types';
import { Card, CardHeader, CardTitle, CardContent } from '../ui';
import { JobCard } from './JobCard';

interface JobListProps {
  jobs: Job[];
}

export function JobList({ jobs }: JobListProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent Jobs</CardTitle>
      </CardHeader>
      <CardContent className="divide-y divide-slate-700 max-h-[500px] overflow-y-auto">
        {jobs.length === 0 ? (
          <div className="px-4 py-12 text-center text-slate-400">No jobs yet</div>
        ) : (
          jobs.map((job) => <JobCard key={job.id} job={job} />)
        )}
      </CardContent>
    </Card>
  );
}
