import { Command, CommandRunner } from 'nest-commander';
import { TriggerImprovementUseCase } from '../../../application/use-cases/trigger-improvement.use-case';
import { CoverageFileRepository } from '../../../infrastructure/database/repositories/coverage-file.repository';
import { ConfigService } from '@nestjs/config';
import chalk from 'chalk';

/**
 * CLI Command: Improve Coverage
 * Usage: pnpm cli improve <repository-id>
 *
 * Triggers test generation jobs for ALL low-coverage files in a repository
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
    private readonly coverageFileRepository: CoverageFileRepository,
    private readonly configService: ConfigService,
  ) {
    super();
  }

  async run(inputs: string[]): Promise<void> {
    const [repositoryId] = inputs;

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

      await this.triggerImprovementUseCase.execute({
        repositoryId,
        githubToken,
      });

      console.log(chalk.green('✅ Jobs created!\n'));
      console.log(
        chalk.gray(`View progress: ${chalk.blue('pnpm cli list')}`),
      );
      console.log(
        chalk.gray(`Dashboard: ${chalk.blue('http://localhost:5173')}\n`),
      );
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      console.error(chalk.red(`\n❌ ${errorMessage}\n`));
      process.exit(1);
    }
  }
}
