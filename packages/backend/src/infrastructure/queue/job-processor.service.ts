import { Injectable, Logger } from '@nestjs/common';
import { ImprovementJobRepository } from '../database/repositories/improvement-job.repository';
import { CoverageFileRepository } from '../database/repositories/coverage-file.repository';
import { RepositoryRepository } from '../database/repositories/repository.repository';
import { GitHubService } from '../github/github.service';
import { ClaudeCLIProvider } from '../ai/claude-cli.provider';
import { v4 as uuidv4 } from 'uuid';
import { promises as fs } from 'fs';
import * as path from 'path';

/**
 * Job Processor Service (Infrastructure Layer)
 *
 * Orchestrates the test improvement workflow:
 * 1. Clone repository to isolated temp directory
 * 2. Read source file and check for existing tests
 * 3. Generate tests with Claude CLI (full repo context)
 * 4. Write test file to cloned repo
 * 5. Create branch, commit, and push
 * 6. Create PR via GitHub API
 * 7. Cleanup temp directory (ALWAYS via finally block)
 *
 * Note: Analysis is already complete - this service does NOT re-analyze.
 * Coverage data and file discovery are handled by AnalyzeRepositoryUseCase.
 *
 * Security:
 * - Isolated temp directories per job (UUID-based)
 * - Token in memory only (never written to disk)
 * - Guaranteed cleanup via finally block
 * - Process sandboxing for Claude CLI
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
   * Processes an improvement job
   *
   * @param jobId Job ID to process
   * @param githubToken GitHub token for authentication
   */
  async processJob(jobId: string, githubToken: string): Promise<void> {
    this.logger.log(`Starting job processing: ${jobId}`);
    this.logger.debug(`[JobProcessor] Job ID: ${jobId}`);
    this.logger.debug(`[JobProcessor] GitHub token length: ${githubToken.length} chars`);

    // Fetch job
    this.logger.debug(`[JobProcessor] Fetching job from database...`);
    const job = await this.jobRepository.findById(jobId);
    if (!job) {
      this.logger.error(`[JobProcessor] Job not found: ${jobId}`);
      throw new Error(`Job ${jobId} not found`);
    }
    this.logger.debug(`[JobProcessor] Job found - Status: ${job.status}, Progress: ${job.progress}%`);

    let tempRepoPath: string | null = null;

    try {
      // Mark as running
      this.logger.debug(`[JobProcessor] Marking job as running...`);
      job.markAsRunning();
      await this.jobRepository.save(job);
      this.logger.debug(`[JobProcessor] Job marked as running`);

      // Fetch file and repository info
      this.logger.debug(`[JobProcessor] Fetching file info (fileId: ${job.fileId})...`);
      const file = await this.fileRepository.findById(job.fileId);
      if (!file) {
        this.logger.error(`[JobProcessor] File not found: ${job.fileId}`);
        throw new Error(`File ${job.fileId} not found`);
      }
      this.logger.debug(`[JobProcessor] File found: ${file.filePath} (${file.coveragePercentage.toFixed(2)}% coverage)`);

      this.logger.debug(`[JobProcessor] Fetching repository info (repoId: ${job.repositoryId})...`);
      const repository = await this.repositoryRepository.findById(
        job.repositoryId,
      );
      if (!repository) {
        this.logger.error(`[JobProcessor] Repository not found: ${job.repositoryId}`);
        throw new Error(`Repository ${job.repositoryId} not found`);
      }
      this.logger.debug(`[JobProcessor] Repository found: ${repository.owner}/${repository.name}`);
      this.logger.debug(`[JobProcessor] Default branch: ${repository.defaultBranch}`);

      // Update progress: 10%
      this.logger.debug(`[JobProcessor] Updating progress to 10%...`);
      job.updateProgress(10);
      await this.jobRepository.save(job);

      // STEP 1: Clone repository to isolated temp directory
      this.logger.log(
        `Cloning ${repository.owner}/${repository.name} (auto-detecting default branch)`,
      );
      this.logger.debug(`[JobProcessor] STEP 1: Clone repository`);
      this.logger.debug(`[JobProcessor] Owner: ${repository.owner}`);
      this.logger.debug(`[JobProcessor] Repo: ${repository.name}`);

      tempRepoPath = await this.githubService.cloneRepository(
        repository.owner,
        repository.name,
        githubToken,
        undefined, // Let Git detect default branch automatically
      );

      this.logger.log(`Repository cloned to ${tempRepoPath}`);
      this.logger.debug(`[JobProcessor] Temp repo path: ${tempRepoPath}`);

      // Create .claude/settings.json for Claude CLI authentication
      this.logger.debug(`[JobProcessor] Setting up Claude CLI config...`);
      await this.setupClaudeConfig(tempRepoPath);
      this.logger.debug(`[JobProcessor] Claude CLI config created`);

      // Update progress: 30%
      this.logger.debug(`[JobProcessor] Updating progress to 30%...`);
      job.updateProgress(30);
      await this.jobRepository.save(job);

      // STEP 2: Read source file from cloned repo (analysis already done)
      this.logger.debug(`[JobProcessor] STEP 2: Read source file`);
      const sourceFilePath = path.join(tempRepoPath, file.filePath);
      this.logger.debug(`[JobProcessor] Source file path: ${sourceFilePath}`);
      const sourceContent = await fs.readFile(sourceFilePath, 'utf-8');
      this.logger.debug(`[JobProcessor] Source file size: ${sourceContent.length} chars`);

      // Check for existing tests in cloned repo using glob
      this.logger.debug(`[JobProcessor] Looking for existing tests...`);
      const testFilePath = await this.githubService.findOrGetTestFilePath(
        file.filePath,
        tempRepoPath,
      );
      const absoluteTestPath = path.join(tempRepoPath, testFilePath);
      this.logger.debug(`[JobProcessor] Test file path: ${testFilePath}`);
      this.logger.debug(`[JobProcessor] Absolute test path: ${absoluteTestPath}`);
      
      let existingTests: string | undefined;

      try {
        existingTests = await fs.readFile(absoluteTestPath, 'utf-8');
        this.logger.log(`Found existing tests at ${testFilePath}`);
        this.logger.debug(`[JobProcessor] Existing test size: ${existingTests.length} chars`);
      } catch {
        // No existing tests
        existingTests = undefined;
        this.logger.log(
          `No existing tests found, will create at ${testFilePath}`,
        );
        this.logger.debug(`[JobProcessor] Will create new test file`);
      }

      // Update progress: 40%
      this.logger.debug(`[JobProcessor] Updating progress to 40%...`);
      job.updateProgress(40);
      await this.jobRepository.save(job);

      // STEP 3: Generate tests with Claude CLI (FULL REPO CONTEXT)
      this.logger.log(
        `Generating tests for ${file.filePath} with full repo context`,
      );
      this.logger.debug(`[JobProcessor] STEP 3: Generate tests with AI`);
      this.logger.debug(`[JobProcessor] Source file: ${file.filePath}`);
      this.logger.debug(`[JobProcessor] Has existing tests: ${!!existingTests}`);
      this.logger.debug(`[JobProcessor] Uncovered lines: ${file.uncoveredLines?.join(', ') || 'none'}`);
      this.logger.debug(`[JobProcessor] Calling AI provider...`);

      const result = await this.aiProvider.generateTests({
        sourceFilePath: file.filePath,
        sourceContent,
        existingTestContent: existingTests,
        uncoveredLines: file.uncoveredLines,
        repoPath: tempRepoPath, // 🔑 KEY: Claude CLI gets full repo context
        jobId, // 🔒 SECURITY: Enable violation monitoring
      });

      this.logger.log(
        `Tests generated successfully in ${result.executionTime}ms`,
      );
      this.logger.debug(`[JobProcessor] Test content size: ${result.testContent.length} chars`);
      this.logger.debug(`[JobProcessor] Metadata: ${JSON.stringify(result.metadata)}`);

      // Update progress: 60%
      this.logger.debug(`[JobProcessor] Updating progress to 60%...`);
      job.updateProgress(60);
      await this.jobRepository.save(job);

      // STEP 4: Write test file to cloned repo
      this.logger.debug(`[JobProcessor] STEP 4: Write test file`);
      // Create __tests__ directory if it doesn't exist
      const testDir = path.dirname(absoluteTestPath);
      this.logger.debug(`[JobProcessor] Test directory: ${testDir}`);
      this.logger.debug(`[JobProcessor] Creating test directory if needed...`);
      await fs.mkdir(testDir, { recursive: true });

      this.logger.debug(`[JobProcessor] Writing test file...`);
      await fs.writeFile(absoluteTestPath, result.testContent, 'utf-8');
      this.logger.log(`Test file written to ${absoluteTestPath}`);
      this.logger.debug(`[JobProcessor] Test file size: ${result.testContent.length} bytes`);

      // Update progress: 70%
      this.logger.debug(`[JobProcessor] Updating progress to 70%...`);
      job.updateProgress(70);
      await this.jobRepository.save(job);

      // STEP 5: Create branch and commit
      this.logger.debug(`[JobProcessor] STEP 5: Create branch and commit`);
      const branchName = `improve-coverage-${file.filePath
        .replace(/[^a-zA-Z0-9]/g, '-')
        .toLowerCase()}-${uuidv4().slice(0, 8)}`;

      this.logger.debug(`[JobProcessor] Branch name: ${branchName}`);
      this.logger.debug(`[JobProcessor] Creating branch...`);
      await this.githubService.createBranch(tempRepoPath, branchName);
      this.logger.log(`Created branch ${branchName}`);

      const commitMessage = `test: improve coverage for ${file.filePath}

Generated by TS Coverage Improver using Claude CLI
- Current coverage: ${file.coveragePercentage.toFixed(2)}%
- Target: 80%+`;

      this.logger.debug(`[JobProcessor] Commit message:\n${commitMessage}`);
      this.logger.debug(`[JobProcessor] Files to commit: ${testFilePath}`);
      this.logger.debug(`[JobProcessor] Committing and pushing...`);
      
      await this.githubService.commitAndPush(
        tempRepoPath,
        [testFilePath], // Files to commit
        commitMessage,
        branchName,
        githubToken,
        repository.owner,
        repository.name,
      );

      this.logger.log(`Committed and pushed to ${branchName}`);
      this.logger.debug(`[JobProcessor] Push completed successfully`);

      // Update progress: 85%
      this.logger.debug(`[JobProcessor] Updating progress to 85%...`);
      job.updateProgress(85);
      await this.jobRepository.save(job);

      // STEP 6: Create pull request via GitHub API
      this.logger.log(`Creating pull request for ${file.filePath}`);
      this.logger.debug(`[JobProcessor] STEP 6: Create pull request`);

      const prTitle = `test: improve coverage for ${file.filePath}`;
      this.logger.debug(`[JobProcessor] PR title: ${prTitle}`);
      
      const prBody = this.buildPRBody(
        file.filePath,
        file.coveragePercentage,
        result.metadata,
      );
      this.logger.debug(`[JobProcessor] PR body length: ${prBody.length} chars`);

      // Use GitHub API to create PR (branch already pushed)
      this.logger.debug(`[JobProcessor] Creating PR via GitHub API...`);
      this.logger.debug(`[JobProcessor] Head branch: ${branchName}`);
      this.logger.debug(`[JobProcessor] Base branch: ${repository.defaultBranch}`);
      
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
      this.logger.debug(`[JobProcessor] PR URL: ${prUrl}`);

      // Update progress: 95%
      this.logger.debug(`[JobProcessor] Updating progress to 95%...`);
      job.updateProgress(95);
      await this.jobRepository.save(job);

      // Mark job as completed
      this.logger.debug(`[JobProcessor] Marking job as completed...`);
      job.markAsCompleted(prUrl);
      await this.jobRepository.save(job);

      this.logger.log(`Job ${jobId} completed successfully. PR: ${prUrl}`);
      this.logger.debug(`[JobProcessor] Job completed - final status: ${job.status}`);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      this.logger.error(`Job ${jobId} failed: ${errorMessage}`);
      this.logger.debug(`[JobProcessor] Error details: ${error instanceof Error ? error.stack : 'No stack trace'}`);
      this.logger.debug(`[JobProcessor] Current progress: ${job.progress}%`);

      // Mark job as failed
      this.logger.debug(`[JobProcessor] Marking job as failed...`);
      job.markAsFailed(errorMessage);
      await this.jobRepository.save(job);
      this.logger.debug(`[JobProcessor] Job marked as failed`);

      throw error;
    } finally {
      // CRITICAL: ALWAYS cleanup temp directory
      if (tempRepoPath) {
        this.logger.log(`Cleaning up temp repository: ${tempRepoPath}`);
        this.logger.debug(`[JobProcessor] CLEANUP: Removing ${tempRepoPath}`);
        await this.githubService.cleanup(tempRepoPath);
        this.logger.debug(`[JobProcessor] CLEANUP: Complete`);
      } else {
        this.logger.debug(`[JobProcessor] CLEANUP: No temp directory to clean up`);
      }
    }
  }

  /**
   * Creates pull request via GitHub API
   * Used after branch is already pushed
   *
   * @private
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
   * Builds pull request body
   */
  private buildPRBody(
    filePath: string,
    currentCoverage: number,
    metadata?: {
      model?: string;
      executionTime?: number;
      confidence?: number;
    },
  ): string {
    return `## Coverage Improvement

This PR improves test coverage for \`${filePath}\`.

**Current Coverage:** ${currentCoverage.toFixed(2)}%
**Target:** 80%+

### Changes
- Added/improved comprehensive tests
- Covered edge cases and error scenarios
- Following Jest best practices
- Generated using AI (Claude CLI)

### AI Generation Details
- Provider: ${metadata?.model || 'claude-3-sonnet'}
- Execution time: ${metadata?.executionTime || 'N/A'}ms
- Confidence: ${metadata?.confidence ? (metadata.confidence * 100).toFixed(0) + '%' : 'N/A'}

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
   * Sets up Claude CLI configuration in repository
   * Creates .claude/settings.json with apiKeyHelper and .env file
   *
   * SECURITY NOTE (Take-Home Assessment):
   * Currently writes ANTHROPIC_API_KEY to .env file for simplicity and demonstrability.
   * 
   * KNOWN LIMITATION:
   * Malicious repository code could potentially read this file via:
   * - package.json post-install scripts
   * - git hooks (pre-commit, etc.)
   * - hidden executables
   * 
   * PRODUCTION MITIGATION (Current):
   * - Sandbox runtime blocks network exfiltration (allow-only: api.anthropic.com, github.com)
   * - Temporary directory cleaned up after job completion
   * - Token never persists beyond job lifecycle
   * 
   * PRODUCTION RECOMMENDATION:
   * See PRODUCTION_TOKEN_MANAGEMENT.md for enterprise-grade approach:
   * 1. Store ANTHROPIC_API_KEY in AWS Secrets Manager (not env var)
   * 2. Pass token directly to sandboxed Claude CLI process via env
   * 3. Sandboxed process has separate process space - repo code can't access parent env
   * 4. Network filtering prevents exfiltration even if somehow accessed
   * 
   * Implementation (production):
   * ```typescript
   * // Fetch from secrets manager
   * const apiKey = await secretsService.getAnthropicApiKey();
   * 
   * // Pass directly to sandboxed process (not via .env file)
   * await enhancedSandbox.executeCLI({
   *   ...options,
   *   env: { ANTHROPIC_API_KEY: apiKey }
   * });
   * ```
   *
   * @param repoPath Path to cloned repository
   * @private
   */
  private async setupClaudeConfig(repoPath: string): Promise<void> {
    this.logger.debug(`[JobProcessor] setupClaudeConfig: Starting...`);
    const claudeDir = path.join(repoPath, '.claude');
    this.logger.debug(`[JobProcessor] setupClaudeConfig: Claude dir = ${claudeDir}`);
    
    // Create .claude directory
    this.logger.debug(`[JobProcessor] setupClaudeConfig: Creating .claude directory...`);
    await fs.mkdir(claudeDir, { recursive: true });

    // Create .env file in the cloned repo with ANTHROPIC_API_KEY
    const apiKey = process.env.ANTHROPIC_API_KEY || '';
    if (!apiKey) {
      this.logger.error(`[JobProcessor] setupClaudeConfig: ANTHROPIC_API_KEY not found in environment`);
      throw new Error('ANTHROPIC_API_KEY environment variable not found');
    }
    this.logger.debug(`[JobProcessor] setupClaudeConfig: API key found (${apiKey.length} chars)`);
    
    const envFilePath = path.join(repoPath, '.env');
    this.logger.debug(`[JobProcessor] setupClaudeConfig: Writing .env to ${envFilePath}`);
    await fs.writeFile(
      envFilePath,
      `ANTHROPIC_API_KEY=${apiKey}\n`,
      'utf-8',
    );
    this.logger.debug(`[JobProcessor] setupClaudeConfig: .env file written`);

    // Ensure .env is in .gitignore to prevent accidental commit
    const gitignorePath = path.join(repoPath, '.gitignore');
    this.logger.debug(`[JobProcessor] setupClaudeConfig: Checking .gitignore...`);
    try {
      const gitignoreContent = await fs.readFile(gitignorePath, 'utf-8');
      if (!gitignoreContent.includes('.env')) {
        this.logger.debug(`[JobProcessor] setupClaudeConfig: Adding .env to .gitignore`);
        await fs.appendFile(gitignorePath, '\n.env\n', 'utf-8');
      } else {
        this.logger.debug(`[JobProcessor] setupClaudeConfig: .env already in .gitignore`);
      }
    } catch {
      // .gitignore doesn't exist, create it
      this.logger.debug(`[JobProcessor] setupClaudeConfig: .gitignore not found, creating new one`);
      await fs.writeFile(gitignorePath, '.env\n', 'utf-8');
    }

    // Create settings.json with apiKeyHelper that reads from local .env
    const settings = {
      apiKeyHelper: 'source .env && echo $ANTHROPIC_API_KEY',
    };

    const settingsPath = path.join(claudeDir, 'settings.json');
    this.logger.debug(`[JobProcessor] setupClaudeConfig: Writing settings.json to ${settingsPath}`);
    this.logger.debug(`[JobProcessor] setupClaudeConfig: Settings content: ${JSON.stringify(settings)}`);
    
    await fs.writeFile(
      settingsPath,
      JSON.stringify(settings, null, 2),
      'utf-8',
    );

    this.logger.log(`Created Claude CLI config in ${repoPath}/.claude`);
    this.logger.debug(`[JobProcessor] setupClaudeConfig: Complete`);
  }
}
