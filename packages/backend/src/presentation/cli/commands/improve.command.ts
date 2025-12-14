import { Command, CommandRunner, Option } from 'nest-commander';
import { TriggerImprovementUseCase } from '../../../application/use-cases/trigger-improvement.use-case';
import { GetJobStatusUseCase } from '../../../application/use-cases/get-job-status.use-case';
import { CoverageFileRepository } from '../../../infrastructure/database/repositories/coverage-file.repository';
import { ImprovementJobRepository } from '../../../infrastructure/database/repositories/improvement-job.repository';
import { ConfigService } from '@nestjs/config';
import chalk from 'chalk';

interface ImproveCommandOptions {
  wait?: boolean;
}

/**
 * CLI Command: Improve Coverage
 * Usage: pnpm cli improve <repository-id> [--wait]
 *
 * Triggers test generation jobs for ALL low-coverage files in a repository
 * 
 * Options:
 * --wait, -w: Wait for job completion and show PR URL when ready
 */
@Command({
  name: 'improve',
  description: 'Generate tests for all low-coverage files in a repository',
  arguments: '<repository-id>',
  options: { isDefault: false },
})
export class ImproveCommand extends CommandRunner {
  constructor(
    private readonly triggerImprovementUseCase: TriggerImprovementUseCase,
    private readonly getJobStatusUseCase: GetJobStatusUseCase,
    private readonly coverageFileRepository: CoverageFileRepository,
    private readonly jobRepository: ImprovementJobRepository,
    private readonly configService: ConfigService,
  ) {
    super();
  }

  @Option({
    flags: '-w, --wait',
    description: 'Wait for job completion and show PR URL',
  })
  parseWait(): boolean {
    return true;
  }

  async run(inputs: string[], options?: ImproveCommandOptions): Promise<void> {
    const [repositoryId] = inputs;
    const shouldWait = options?.wait || false;

    // Get tokens from environment
    const githubToken = this.configService.get<string>('GITHUB_TOKEN') || '';
    const anthropicApiKey =
      this.configService.get<string>('ANTHROPIC_API_KEY') || '';

    // Validate required API key
    if (!anthropicApiKey) {
      console.error(
        chalk.red('\n❌ ANTHROPIC_API_KEY not set in .env file\n'),
      );
      process.exit(1);
    }

    console.log(chalk.blue('\n📊 Analyzing repository...\n'));

    try {
      // Get all files for the repository
      const allFiles =
        await this.coverageFileRepository.findByRepositoryId(repositoryId);

      if (allFiles.length === 0) {
        console.log(
          chalk.yellow(`⚠️  No files found for repository: ${repositoryId}\n`),
        );
        console.log(
          chalk.gray('Run: pnpm cli analyze <repo-url> first\n'),
        );
        process.exit(1);
      }

      // Filter low-coverage files
      const lowCoverageFiles = allFiles.filter((file) =>
        file.needsImprovement(80),
      );

      console.log(chalk.bold('Coverage Summary:'));
      console.log(
        chalk.gray(
          `├─ Total files: ${allFiles.length}`,
        ),
      );
      console.log(
        chalk.gray(
          `├─ Low coverage (<80%): ${chalk.yellow(lowCoverageFiles.length)}`,
        ),
      );
      console.log(
        chalk.gray(
          `└─ Good coverage (≥80%): ${chalk.green(allFiles.length - lowCoverageFiles.length)}\n`,
        ),
      );

      if (lowCoverageFiles.length === 0) {
        console.log(chalk.green('✅ All files have ≥80% coverage!\n'));
        process.exit(0);
      }

      // Show files to improve
      console.log(chalk.bold('Files to improve:'));
      lowCoverageFiles.slice(0, 5).forEach((file, index) => {
        const symbol = index === lowCoverageFiles.length - 1 ? '└─' : '├─';
        console.log(
          chalk.gray(
            `${symbol} ${file.filePath} ${chalk.yellow(`(${file.coveragePercentage.toFixed(1)}%)`)}`,
          ),
        );
      });
      if (lowCoverageFiles.length > 5) {
        console.log(
          chalk.gray(`└─ ...and ${lowCoverageFiles.length - 5} more\n`),
        );
      } else {
        console.log();
      }

      // Trigger jobs
      console.log(
        chalk.blue(`🚀 Creating ${lowCoverageFiles.length} job(s)...\n`),
      );

      const result = await this.triggerImprovementUseCase.execute({
        repositoryId,
        githubToken,
      });

      console.log(chalk.green('✅ Job created!\n'));
      console.log(chalk.gray(`Job ID: ${result.jobId}`));
      console.log(chalk.gray(`Files: ${result.totalFiles}\n`));

      if (shouldWait) {
        console.log(chalk.blue('⏳ Waiting for job to complete...\n'));
        await this.waitForJobCompletion(result.jobId);
      } else {
        console.log(
          chalk.gray(`View progress: ${chalk.blue('pnpm cli status ' + result.jobId)}`),
        );
        console.log(
          chalk.gray(`Dashboard: ${chalk.blue('http://localhost:5173')}\n`),
        );
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      console.error(chalk.red(`\n❌ ${errorMessage}\n`));
      process.exit(1);
    }
  }

  /**
   * Polls job status until completion or failure
   */
  private async waitForJobCompletion(jobId: string): Promise<void> {
    const pollInterval = 3000; // 3 seconds
    let lastProgress = -1;

    while (true) {
      try {
        const job = await this.getJobStatusUseCase.execute(jobId);

        // Show progress updates
        if (job.progress !== lastProgress) {
          const progressBar = this.getProgressBar(job.progress);
          console.log(
            chalk.gray(
              `Progress: ${progressBar} ${job.processedFiles}/${job.totalFiles} files`,
            ),
          );
          lastProgress = job.progress;
        }

        // Check if job is complete
        if (job.status === 'COMPLETED') {
          console.log(chalk.green('\n✅ Job completed successfully!\n'));
          console.log(chalk.bold('Pull Request:'));
          console.log(chalk.blue(`  ${job.prUrl}\n`));
          return;
        }

        // Check if job failed
        if (job.status === 'FAILED') {
          console.log(chalk.red('\n❌ Job failed!\n'));
          if (job.error) {
            console.log(chalk.gray(`Error: ${job.error}\n`));
          }
          process.exit(1);
        }

        // Wait before next poll
        await new Promise((resolve) => setTimeout(resolve, pollInterval));
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        console.error(chalk.red(`\n❌ Error checking job status: ${errorMessage}\n`));
        process.exit(1);
      }
    }
  }

  /**
   * Creates a simple progress bar
   */
  private getProgressBar(progress: number): string {
    const barLength = 20;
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
}
