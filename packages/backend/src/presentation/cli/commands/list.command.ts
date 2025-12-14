import { Command, CommandRunner } from 'nest-commander';
import { ListJobsUseCase } from '../../../application/use-cases/list-jobs.use-case';
import { CoverageFileRepository } from '../../../infrastructure/database/repositories/coverage-file.repository';
import { RepositoryRepository } from '../../../infrastructure/database/repositories/repository.repository';
import Table from 'cli-table3';
import chalk from 'chalk';

/**
 * CLI Command: List Jobs
 * Usage: pnpm cli list
 * 
 * Displays:
 * - Each file's coverage percentage
 * - Progress of ongoing improvements
 * - Link to PR when available
 */
@Command({
  name: 'list',
  description: 'Display all jobs with coverage, progress, and PR links',
  options: { isDefault: false },
})
export class ListCommand extends CommandRunner {
  constructor(
    private readonly listJobsUseCase: ListJobsUseCase,
    private readonly coverageFileRepository: CoverageFileRepository,
    private readonly repositoryRepository: RepositoryRepository,
  ) {
    super();
  }

  async run(): Promise<void> {
    console.log(chalk.blue('\n📊 Coverage Improvement Status\n'));

    try {
      const response = await this.listJobsUseCase.execute();
      const jobs = response.jobs;

      if (jobs.length === 0) {
        console.log(chalk.yellow('No jobs found.\n'));
        console.log(
          chalk.gray('Run "pnpm cli analyze <repo-url>" to analyze a repository\n'),
        );
        return;
      }

      // Group jobs by repository
      const jobsByRepo = new Map<string, typeof jobs>();
      for (const job of jobs) {
        if (!jobsByRepo.has(job.repositoryId)) {
          jobsByRepo.set(job.repositoryId, []);
        }
        jobsByRepo.get(job.repositoryId)!.push(job);
      }

      // Display each repository's jobs
      for (const [repoId, repoJobs] of jobsByRepo) {
        const repo = await this.repositoryRepository.findById(repoId);
        const repoName = repo ? `${repo.owner}/${repo.name}` : 'Unknown';

        console.log(chalk.bold(`\n${repoName}`));
        console.log(chalk.gray('─'.repeat(80)));

        const table = new Table({
          head: [
            chalk.cyan('File'),
            chalk.cyan('Coverage'),
            chalk.cyan('Status'),
            chalk.cyan('Progress'),
            chalk.cyan('PR Link'),
          ],
          colWidths: [35, 12, 12, 12, 25],
        });

        for (const job of repoJobs) {
          const file = await this.coverageFileRepository.findById(job.fileId);
          if (!file) continue;

          // Coverage percentage
          const coverage = `${file.coveragePercentage.toFixed(1)}%`;
          const coloredCoverage =
            file.coveragePercentage < 40
              ? chalk.red(coverage)
              : file.coveragePercentage < 70
                ? chalk.yellow(coverage)
                : file.coveragePercentage < 80
                  ? chalk.blue(coverage)
                  : chalk.green(coverage);

          // Status
          const statusColors = {
            PENDING: chalk.gray('PENDING'),
            RUNNING: chalk.blue('RUNNING'),
            COMPLETED: chalk.green('COMPLETED'),
            FAILED: chalk.red('FAILED'),
          };
          const coloredStatus =
            statusColors[job.status as keyof typeof statusColors] ||
            chalk.white(job.status);

          // Progress
          const progressBar = this.getProgressBar(job.progress);

          // PR Link
          const prLink = job.prUrl
            ? chalk.blue(this.shortenUrl(job.prUrl))
            : chalk.gray('N/A');

          table.push([
            file.filePath,
            coloredCoverage,
            coloredStatus,
            progressBar,
            prLink,
          ]);
        }

        console.log(table.toString());
      }

      // Summary
      const pending = jobs.filter((j) => j.status === 'PENDING').length;
      const running = jobs.filter((j) => j.status === 'RUNNING').length;
      const completed = jobs.filter((j) => j.status === 'COMPLETED').length;
      const failed = jobs.filter((j) => j.status === 'FAILED').length;

      console.log(chalk.bold('\n📈 Summary:'));
      console.log(
        chalk.gray(
          `├─ Total: ${jobs.length} | Pending: ${pending} | Running: ${running} | Completed: ${completed} | Failed: ${failed}`,
        ),
      );
      console.log(
        chalk.gray(`└─ Dashboard: ${chalk.blue('http://localhost:5173')}\n`),
      );
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      console.error(chalk.red(`\n❌ Error: ${errorMessage}\n`));
      process.exit(1);
    }
  }

  private getProgressBar(progress: number): string {
    const barLength = 10;
    const filled = Math.round((progress / 100) * barLength);
    const empty = barLength - filled;

    if (progress === 100) {
      return chalk.green('█'.repeat(barLength) + ' 100%');
    } else if (progress > 0) {
      return (
        chalk.blue('█'.repeat(filled)) +
        chalk.gray('░'.repeat(empty)) +
        ` ${progress}%`
      );
    } else {
      return chalk.gray('░'.repeat(barLength) + '   0%');
    }
  }

  private shortenUrl(url: string): string {
    // Extract PR number from URL
    const match = url.match(/\/pull\/(\d+)$/);
    if (match) {
      return `PR #${match[1]}`;
    }
    return url.substring(0, 20) + '...';
  }
}
