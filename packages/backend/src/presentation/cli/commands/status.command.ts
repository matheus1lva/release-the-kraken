import { Command, CommandRunner } from 'nest-commander';
import { GetJobStatusUseCase } from '../../../application/use-cases/get-job-status.use-case';
import chalk from 'chalk';

/**
 * CLI Command: Check Job Status
 * Usage: pnpm cli status <job-id>
 */
@Command({
  name: 'status',
  description: 'Check the status of a coverage improvement job',
  arguments: '<job-id>',
  options: { isDefault: false },
})
export class StatusCommand extends CommandRunner {
  constructor(private readonly getJobStatusUseCase: GetJobStatusUseCase) {
    super();
  }

  async run(inputs: string[]): Promise<void> {
    const [jobId] = inputs;

    console.log(chalk.blue('\n🔍 Checking job status...\n'));

    try {
      const job = await this.getJobStatusUseCase.execute(jobId);

      // Status with color
      let statusDisplay: string;
      switch (job.status) {
        case 'COMPLETED':
          statusDisplay = chalk.green('✅ COMPLETED');
          break;
        case 'RUNNING':
          statusDisplay = chalk.yellow('⏳ RUNNING');
          break;
        case 'PENDING':
          statusDisplay = chalk.blue('📝 PENDING');
          break;
        case 'FAILED':
          statusDisplay = chalk.red('❌ FAILED');
          break;
        default:
          statusDisplay = job.status;
      }

      console.log(chalk.bold(`Job ID: ${job.id}`));
      console.log(chalk.bold(`Status: ${statusDisplay}`));
      console.log(chalk.bold(`File: ${job.filePath || job.fileId}`));
      console.log(chalk.bold(`Progress: ${job.progress}%`));

      if (job.createdAt) {
        console.log(
          chalk.gray(`Created: ${new Date(job.createdAt).toLocaleString()}`),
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

      if (job.duration) {
        const seconds = Math.floor(job.duration / 1000);
        console.log(chalk.gray(`Duration: ${seconds}s`));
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
}
