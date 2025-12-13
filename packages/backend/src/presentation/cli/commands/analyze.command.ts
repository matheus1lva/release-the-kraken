import { Command, CommandRunner } from 'nest-commander';
import { AnalyzeRepositoryUseCase } from '../../../application/use-cases/analyze-repository.use-case';
import { ConfigService } from '@nestjs/config';
import Table from 'cli-table3';
import chalk from 'chalk';

/**
 * CLI Command: Analyze Repository
 * Usage: pnpm cli analyze <repo-url>
 *
 * Note: Requires GITHUB_TOKEN environment variable
 */
@Command({
  name: 'analyze',
  description: 'Analyze test coverage of a GitHub repository',
  arguments: '<repo-url>',
  options: { isDefault: false },
})
export class AnalyzeCommand extends CommandRunner {
  constructor(
    private readonly analyzeUseCase: AnalyzeRepositoryUseCase,
    private readonly configService: ConfigService,
  ) {
    super();
  }

  async run(inputs: string[]): Promise<void> {
    const [repoUrl] = inputs;

    // Get GitHub token from environment variable (optional for public repos)
    const githubToken = this.configService.get<string>('GITHUB_TOKEN') || '';

    if (!githubToken) {
      console.log(
        chalk.yellow(
          '\n⚠️  No GITHUB_TOKEN found. Proceeding with public access (works for public repos only).\n',
        ),
      );
      console.log(
        chalk.gray(
          'Tip: Set GITHUB_TOKEN in .env for private repos or to avoid rate limits.\n',
        ),
      );
    }

    console.log(chalk.blue('\n🔍 Analyzing repository...\n'));

    try {
      const result = await this.analyzeUseCase.execute({
        repoUrl,
        githubToken,
      });

      console.log(chalk.green('✅ Analysis complete!\n'));
      console.log(chalk.bold(`Repository: ${result.owner}/${result.name}`));
      console.log(chalk.bold(`Repository ID: ${result.repositoryId}`));
      console.log(chalk.bold(`Total TypeScript files: ${result.totalFiles}`));
      console.log(
        chalk.bold(
          `Files needing improvement (< 80%): ${result.lowCoverageFilesCount}\n`,
        ),
      );

      if (result.lowCoverageFiles.length > 0) {
        const table = new Table({
          head: [
            chalk.cyan('File Path'),
            chalk.cyan('Coverage'),
            chalk.cyan('Status'),
          ],
          colWidths: [50, 12, 10],
        });

        result.lowCoverageFiles.forEach((file) => {
          const coverage = `${file.coveragePercentage.toFixed(2)}%`;
          const coloredCoverage =
            file.coveragePercentage < 40
              ? chalk.red(coverage)
              : file.coveragePercentage < 70
                ? chalk.yellow(coverage)
                : chalk.blue(coverage);

          table.push([file.filePath, coloredCoverage, file.status]);
        });

        console.log(table.toString());
      }

      console.log(
        chalk.gray(
          `\nTip: Use "pnpm cli improve ${result.repositoryId}" to generate tests for all low-coverage files\n`,
        ),
      );
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      console.error(chalk.red(`\n❌ Error: ${errorMessage}\n`));
      process.exit(1);
    }
  }
}
