import { Injectable, Logger } from '@nestjs/common';
import { ImprovementJobRepository } from '../database/repositories/improvement-job.repository';
import { CoverageFileRepository } from '../database/repositories/coverage-file.repository';
import { RepositoryRepository } from '../database/repositories/repository.repository';
import { GitHubService } from '../github/github.service';
import { ClaudeCLIProvider } from '../ai/claude-cli.provider';
import { CoverageFile } from '../../domain/entities/coverage-file.entity';
import { v4 as uuidv4 } from 'uuid';
import { promises as fs } from 'fs';
import * as path from 'path';

/**
 * Generated test file info
 */
interface GeneratedTest {
  sourceFilePath: string;
  testFilePath: string;
  testContent: string;
  coveragePercentage: number;
}

/**
 * Job Processor Service (Infrastructure Layer)
 *
 */
@Injectable()
export class JobProcessorService {
  private readonly logger = new Logger(JobProcessorService.name);

  constructor(
    private readonly jobRepository: ImprovementJobRepository,
    private readonly fileRepository: CoverageFileRepository,
    private readonly repositoryRepository: RepositoryRepository,
    private readonly githubService: GitHubService,
    private readonly aiProvider: ClaudeCLIProvider,
  ) {}

  /**
   * Processes an improvement job with multiple files
   *
   * @param jobId Job ID to process
   * @param githubToken GitHub token for authentication
   */
  async processJob(jobId: string, githubToken: string): Promise<void> {
    this.logger.log(`Starting job processing: ${jobId}`);

    // Fetch job
    const job = await this.jobRepository.findById(jobId);
    if (!job) {
      throw new Error(`Job ${jobId} not found`);
    }

    this.logger.log(`Job ${jobId}: ${job.totalFiles} files to process`);

    let tempRepoPath: string | null = null;

    try {
      // Mark as running
      job.markAsRunning();
      await this.jobRepository.save(job);

      // Fetch repository info
      const repository = await this.repositoryRepository.findById(
        job.repositoryId,
      );
      if (!repository) {
        throw new Error(`Repository ${job.repositoryId} not found`);
      }

      this.logger.log(`Processing ${repository.getFullName()}`);

      // Fetch all files to process
      const files: CoverageFile[] = [];
      for (const fileId of job.fileIds) {
        const file = await this.fileRepository.findById(fileId);
        if (file) {
          files.push(file);
        } else {
          this.logger.warn(`File ${fileId} not found, skipping`);
        }
      }

      if (files.length === 0) {
        throw new Error('No valid files found to process');
      }

      this.logger.log(`Found ${files.length} files to improve`);

      // Update progress: 5% - Starting
      job.updateProgress(5);
      await this.jobRepository.save(job);

      // STEP 1: Clone repository
      this.logger.log(`Cloning ${repository.getFullName()}...`);
      tempRepoPath = await this.githubService.cloneRepository(
        repository.owner,
        repository.name,
        githubToken,
        undefined, // Auto-detect default branch
      );
      this.logger.log(`Cloned to ${tempRepoPath}`);

      // Setup Claude CLI config
      await this.setupClaudeConfig(tempRepoPath);

      // Update progress: 10% - Cloned
      job.updateProgress(10);
      await this.jobRepository.save(job);

      const generatedTests = await Promise.all(
        files.map(async (file) => {
          try {
            const generated = await this.generateTestsForFile(
              file,
              tempRepoPath!,
              jobId,
            );

            // Mark file as processed and update progress
            job.markFileProcessed();
            await this.jobRepository.save(job);

            this.logger.log(`Generated tests for ${file.filePath}`);
            return generated;
          } catch (error) {
            const errorMessage =
              error instanceof Error ? error.message : String(error);
            this.logger.error(
              `Failed to generate tests for ${file.filePath}: ${errorMessage}`,
            );
          }
        }),
      );

      // for (let i = 0; i < files.length; i++) {
      //   const file = files[i];
      //   this.logger.log(
      //     `Processing file ${i + 1}/${files.length}: ${file.filePath}`,
      //   );

      //   try {
      //     const generated = await this.generateTestsForFile(
      //       file,
      //       tempRepoPath,
      //       jobId,
      //     );
      //     generatedTests.push(generated);

      //     // Mark file as processed and update progress
      //     job.markFileProcessed();
      //     await this.jobRepository.save(job);

      //     this.logger.log(`Generated tests for ${file.filePath}`);
      //   } catch (error) {
      //     const errorMessage =
      //       error instanceof Error ? error.message : String(error);
      //     this.logger.error(
      //       `Failed to generate tests for ${file.filePath}: ${errorMessage}`,
      //     );
      //     // Continue with other files
      //   }
      // }

      if (generatedTests.length === 0) {
        throw new Error('Failed to generate tests for any files');
      }

      this.logger.log(
        `Generated tests for ${generatedTests.length}/${files.length} files`,
      );

      // Update progress: 90% - Tests generated
      job.updateProgress(90);
      await this.jobRepository.save(job);

      // STEP 3: Create branch and commit all changes
      const branchName = `improve-coverage-${repository.name}-${uuidv4().slice(0, 8)}`;

      this.logger.log(`Creating branch: ${branchName}`);
      await this.githubService.createBranch(tempRepoPath, branchName);

      // Collect all test file paths
      const testFilePaths = generatedTests
        .filter((g) => g !== undefined)
        .map((g) => g.testFilePath);

      // Build commit message
      const commitMessage = this.buildCommitMessage(
        generatedTests.filter((g) => g !== undefined),
      );

      this.logger.log(`Committing ${testFilePaths.length} test files...`);
      await this.githubService.commitAndPush(
        tempRepoPath,
        testFilePaths,
        commitMessage,
        branchName,
        githubToken,
        repository.owner,
        repository.name,
      );

      // Update progress: 95% - Pushed
      job.updateProgress(95);
      await this.jobRepository.save(job);

      // STEP 4: Create pull request
      const prTitle = this.buildPRTitle(
        generatedTests.filter((g) => g !== undefined),
      );
      const prBody = this.buildPRBody(
        generatedTests.filter((g) => g !== undefined),
      );

      this.logger.log(`Creating pull request...`);
      const prUrl = await this.createPRViaAPI(
        repository.owner,
        repository.name,
        githubToken,
        branchName,
        repository.defaultBranch,
        prTitle,
        prBody,
      );

      this.logger.log(`Pull request created: ${prUrl}`);

      // Mark job as completed
      job.markAsCompleted(prUrl);
      await this.jobRepository.save(job);

      this.logger.log(`Job ${jobId} completed successfully. PR: ${prUrl}`);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      this.logger.error(`Job ${jobId} failed: ${errorMessage}`);

      // Mark job as failed
      job.markAsFailed(errorMessage);
      await this.jobRepository.save(job);

      throw error;
    } finally {
      // CRITICAL: ALWAYS cleanup temp directory
      if (tempRepoPath) {
        this.logger.log(`Cleaning up temp repository: ${tempRepoPath}`);
        await this.githubService.cleanup(tempRepoPath);
      }
    }
  }

  /**
   * Generates tests for a single file
   */
  private async generateTestsForFile(
    file: CoverageFile,
    repoPath: string,
    jobId: string,
  ): Promise<GeneratedTest> {
    // Read source file
    const sourceFilePath = path.join(repoPath, file.filePath);
    const sourceContent = await fs.readFile(sourceFilePath, 'utf-8');

    // Find or create test file path
    const testFilePath = await this.githubService.findOrGetTestFilePath(
      file.filePath,
      repoPath,
    );
    const absoluteTestPath = path.join(repoPath, testFilePath);

    // Check for existing tests
    let existingTests: string | undefined;
    try {
      existingTests = await fs.readFile(absoluteTestPath, 'utf-8');
      this.logger.debug(`Found existing tests at ${testFilePath}`);
    } catch {
      existingTests = undefined;
    }

    // Generate tests with AI
    const result = await this.aiProvider.generateTests({
      sourceFilePath: file.filePath,
      sourceContent,
      existingTestContent: existingTests,
      uncoveredLines: file.uncoveredLines,
      repoPath,
      jobId,
    });

    // Write test file
    const testDir = path.dirname(absoluteTestPath);
    await fs.mkdir(testDir, { recursive: true });
    await fs.writeFile(absoluteTestPath, result.testContent, 'utf-8');

    return {
      sourceFilePath: file.filePath,
      testFilePath,
      testContent: result.testContent,
      coveragePercentage: file.coveragePercentage,
    };
  }

  /**
   * Builds commit message for multiple files
   */
  private buildCommitMessage(tests: GeneratedTest[]): string {
    if (tests.length === 1) {
      return `test: improve coverage for ${tests[0].sourceFilePath}

Generated by TS Coverage Improver using Claude CLI
- Current coverage: ${tests[0].coveragePercentage.toFixed(2)}%
- Target: 80%+`;
    }

    const fileList = tests
      .map((t) => `- ${t.sourceFilePath} (${t.coveragePercentage.toFixed(2)}%)`)
      .join('\n');

    return `test: improve coverage for ${tests.length} files

Generated by TS Coverage Improver using Claude CLI

Files improved:
${fileList}`;
  }

  /**
   * Builds PR title
   */
  private buildPRTitle(tests: GeneratedTest[]): string {
    if (tests.length === 1) {
      return `test: improve coverage for ${tests[0].sourceFilePath}`;
    }
    return `test: improve coverage for ${tests.length} files`;
  }

  /**
   * Builds PR body for multiple files
   */
  private buildPRBody(tests: GeneratedTest[]): string {
    const fileTable = tests
      .map(
        (t) =>
          `| \`${t.sourceFilePath}\` | ${t.coveragePercentage.toFixed(2)}% |`,
      )
      .join('\n');

    const avgCoverage =
      tests.reduce((sum, t) => sum + t.coveragePercentage, 0) / tests.length;

    return `## Coverage Improvement

This PR improves test coverage for **${tests.length} file${tests.length > 1 ? 's' : ''}**.

### Files Improved

| File | Current Coverage |
|------|-----------------|
${fileTable}

**Average Coverage:** ${avgCoverage.toFixed(2)}%
**Target:** 80%+

### Changes
- Added/improved comprehensive tests for each file
- Covered edge cases and error scenarios
- Following Jest best practices
- Generated using AI (Claude CLI)

### Testing
\`\`\`bash
npm test
npm run test:coverage
\`\`\`

---
*Generated by TS Coverage Improver using Claude CLI*
`;
  }

  /**
   * Creates pull request via GitHub API
   */
  private async createPRViaAPI(
    owner: string,
    repo: string,
    token: string,
    headBranch: string,
    baseBranch: string,
    title: string,
    body: string,
  ): Promise<string> {
    const { Octokit } = await import('@octokit/rest');
    const octokit = new Octokit({ auth: token });

    const { data: pr } = await octokit.pulls.create({
      owner,
      repo,
      title,
      body,
      head: headBranch,
      base: baseBranch,
    });

    return pr.html_url;
  }

  /**
   * Sets up Claude CLI configuration in repository
   */
  private async setupClaudeConfig(repoPath: string): Promise<void> {
    const claudeDir = path.join(repoPath, '.claude');
    await fs.mkdir(claudeDir, { recursive: true });

    // Create .env file with API key
    const apiKey = process.env.ANTHROPIC_API_KEY || '';
    if (!apiKey) {
      throw new Error('ANTHROPIC_API_KEY environment variable not found');
    }

    const envFilePath = path.join(repoPath, '.env');
    await fs.writeFile(envFilePath, `ANTHROPIC_API_KEY=${apiKey}\n`, 'utf-8');

    // Ensure .env is in .gitignore
    const gitignorePath = path.join(repoPath, '.gitignore');
    try {
      const gitignoreContent = await fs.readFile(gitignorePath, 'utf-8');
      if (!gitignoreContent.includes('.env')) {
        await fs.appendFile(gitignorePath, '\n.env\n', 'utf-8');
      }
    } catch {
      await fs.writeFile(gitignorePath, '.env\n', 'utf-8');
    }

    // Create settings.json with apiKeyHelper
    const settings = {
      apiKeyHelper: 'source .env && echo $ANTHROPIC_API_KEY',
    };

    const settingsPath = path.join(claudeDir, 'settings.json');
    await fs.writeFile(
      settingsPath,
      JSON.stringify(settings, null, 2),
      'utf-8',
    );

    this.logger.debug(`Created Claude CLI config in ${repoPath}/.claude`);
  }
}
