import { Command, CommandRunner } from 'nest-commander';
import { GetJobStatusUseCase } from '../../../application/use-cases/get-job-status.use-case';
import { ImprovementJobRepository } from '../../../infrastructure/database/repositories/improvement-job.repository';
import { RepositoryRepository } from '../../../infrastructure/database/repositories/repository.repository';
import { Repository } from '../../../domain/entities/repository.entity';
import { JobStatus } from '../../../domain/enums/job-status.enum';
import chalk from 'chalk';

/**
 * CLI Command: Check Job Status
 *
 * Usage:
 *   pnpm cli status <job-id>           # By job ID
 *   pnpm cli status <repository-id>    # Latest job for repository
 *   pnpm cli status owner/repo         # Latest job by repo name
 */
@Command({
  name: 'status',
  description: 'Check the status of a coverage improvement job',
  arguments: '<identifier>',
  options: { isDefault: false },
})
export class StatusCommand extends CommandRunner {
  constructor(
    private readonly getJobStatusUseCase: GetJobStatusUseCase,
    private readonly jobRepository: ImprovementJobRepository,
    private readonly repositoryRepository: RepositoryRepository,
  ) {
    super();
  }

  async run(inputs: string[]): Promise<void> {
    const [identifier] = inputs;

    console.log(chalk.blue('\n🔍 Checking job status...\n'));

    try {
      // Determine what type of identifier this is
      const job = await this.resolveJob(identifier);

      if (!job) {
        console.error(chalk.red(`\n❌ No job found for: ${identifier}\n`));
        console.log(chalk.gray('Usage:'));
        console.log(chalk.gray('  pnpm cli status <job-id>'));
        console.log(chalk.gray('  pnpm cli status <repository-id>'));
        console.log(chalk.gray('  pnpm cli status owner/repo'));
        process.exit(1);
      }

      // Status with color
      let statusDisplay: string;
      switch (job.status) {
        case JobStatus.COMPLETED:
          statusDisplay = chalk.green('✅ COMPLETED');
          break;
        case JobStatus.RUNNING:
          statusDisplay = chalk.yellow('⏳ RUNNING');
          break;
        case JobStatus.PENDING:
          statusDisplay = chalk.blue('📝 PENDING');
          break;
        case JobStatus.FAILED:
          statusDisplay = chalk.red('❌ FAILED');
          break;
        default:
          statusDisplay = job.status;
      }

      console.log(chalk.bold(`Job ID: ${job.id}`));
      console.log(chalk.bold(`Status: ${statusDisplay}`));
      console.log(chalk.bold(`Files: ${job.totalFiles}`));
      console.log(
        chalk.bold(`Processed: ${job.processedFiles}/${job.totalFiles}`),
      );
      console.log(chalk.bold(`Progress: ${job.progress}%`));

      // Show progress bar
      const progressBar = this.createProgressBar(job.progress);
      console.log(progressBar);

      if (job.createdAt) {
        console.log(
          chalk.gray(`\nCreated: ${new Date(job.createdAt).toLocaleString()}`),
        );
      }

      if (job.startedAt) {
        console.log(
          chalk.gray(`Started: ${new Date(job.startedAt).toLocaleString()}`),
        );
      }

      if (job.completedAt) {
        console.log(
          chalk.gray(
            `Completed: ${new Date(job.completedAt).toLocaleString()}`,
          ),
        );
      }

      const duration = job.getDuration();
      if (duration) {
        const seconds = Math.floor(duration / 1000);
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = seconds % 60;
        const durationStr =
          minutes > 0 ? `${minutes}m ${remainingSeconds}s` : `${seconds}s`;
        console.log(chalk.gray(`Duration: ${durationStr}`));
      }

      if (job.prUrl) {
        console.log(chalk.green(`\n🎉 Pull Request: ${job.prUrl}`));
      }

      if (job.error) {
        console.log(chalk.red(`\n❌ Error: ${job.error}`));
      }

      console.log();
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      console.error(chalk.red(`\n❌ Error: ${errorMessage}\n`));
      process.exit(1);
    }
  }

  /**
   * Resolves identifier to a job
   * Supports: job ID, repository ID, or owner/repo format
   */
  private async resolveJob(identifier: string) {
    // Check if it's an owner/repo format
    if (identifier.includes('/')) {
      const [owner, name] = identifier.split('/');
      if (owner && name) {
        // Generate repository ID and find latest job
        const repoId = Repository.generateId(owner, name);
        const job = await this.jobRepository.findLatestByRepositoryId(repoId);
        if (job) return job;
      }
    }

    // Try as job ID first
    const jobById = await this.jobRepository.findById(identifier);
    if (jobById) return jobById;

    // Try as repository ID
    const jobByRepoId =
      await this.jobRepository.findLatestByRepositoryId(identifier);
    if (jobByRepoId) return jobByRepoId;

    return null;
  }

  /**
   * Creates a visual progress bar
   */
  private createProgressBar(progress: number): string {
    const width = 30;
    const filled = Math.round((progress / 100) * width);
    const empty = width - filled;

    const filledBar = chalk.green('█'.repeat(filled));
    const emptyBar = chalk.gray('░'.repeat(empty));

    return `[${filledBar}${emptyBar}] ${progress}%`;
  }
}
