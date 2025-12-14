import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Octokit } from '@octokit/rest';
import * as path from 'path';
import simpleGit, { SimpleGit } from 'simple-git';
import { promises as fs } from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { glob } from 'glob';
import { RamdiskService } from '../ramdisk/ramdisk.service';

export interface CoverageData {
  filePath: string;
  coveragePercentage: number;
  totalLines: number;
  coveredLines: number;
  uncoveredLines: number[];
}

export interface TypeScriptFile {
  path: string;
  sha: string;
  size: number;
}

/**
 * GitHub Service (Infrastructure Layer)
 *
 * HYBRID APPROACH:
 * - Analysis: API-only (fast, no cloning) ✅
 * - Job Processing: Git cloning (better context for AI) ✅
 *
 * Security measures for cloning:
 * - Isolated temp directories per job (on RAM disk for performance)
 * - Tokens in memory only (never written to disk)
 * - Guaranteed cleanup via finally blocks
 * - Process isolation when used with SandboxService
 */
@Injectable()
export class GitHubService {
  private readonly logger = new Logger(GitHubService.name);

  constructor(private readonly ramdisk: RamdiskService) {}

  /**
   * Lists all TypeScript source files in repository
   * Excludes test files and node_modules
   *
   * @param owner Repository owner
   * @param repo Repository name
   * @param token GitHub access token
   * @param branch Branch name (default: main)
   * @returns Array of TypeScript files
   */
  async listTypeScriptFiles(
    owner: string,
    repo: string,
    token: string,
    branch: string = 'main',
  ): Promise<TypeScriptFile[]> {
    this.logger.log(`Listing TypeScript files in ${owner}/${repo}`);

    const octokit = new Octokit({ auth: token });

    try {
      // Get repository to find default branch if not specified
      const { data: repoData } = await octokit.repos.get({ owner, repo });
      const targetBranch = branch === 'main' ? repoData.default_branch : branch;

      // Use Git Trees API to get all files recursively
      const { data: tree } = await octokit.git.getTree({
        owner,
        repo,
        tree_sha: targetBranch,
        recursive: 'true',
      });

      // Filter TypeScript source files (exclude tests)
      const tsFiles = tree.tree
        .filter(
          (item) =>
            item.type === 'blob' &&
            item.path &&
            item.path.endsWith('.ts') &&
            !item.path.includes('.test.') &&
            !item.path.includes('.spec.') &&
            !item.path.startsWith('node_modules/') &&
            !item.path.startsWith('dist/') &&
            !item.path.startsWith('coverage/'),
        )
        .map((item) => ({
          path: item.path,
          sha: item.sha,
          size: item.size || 0,
        }));

      this.logger.log(`Found ${tsFiles.length} TypeScript files`);
      return tsFiles;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      this.logger.error(`Failed to list TypeScript files: ${errorMessage}`);
      throw new Error(`Failed to list TypeScript files: ${errorMessage}`);
    }
  }

  /**
   * Fetches file content via GitHub API
   *
   * @param owner Repository owner
   * @param repo Repository name
   * @param filePath Path to file
   * @param token GitHub access token
   * @param ref Branch, tag, or commit SHA
   * @returns File content as string
   */
  async getFileContent(
    owner: string,
    repo: string,
    filePath: string,
    token: string,
    ref: string = 'main',
  ): Promise<string> {
    this.logger.debug(`Fetching file: ${filePath} from ${owner}/${repo}`);

    const octokit = new Octokit({ auth: token });

    try {
      const { data } = await octokit.repos.getContent({
        owner,
        repo,
        path: filePath,
        ref,
      });

      // GitHub returns base64-encoded content
      if ('content' in data && typeof data.content === 'string') {
        const content = Buffer.from(data.content, 'base64').toString('utf-8');
        this.logger.debug(
          `Successfully fetched ${filePath} (${content.length} bytes)`,
        );
        return content;
      }

      throw new Error(`${filePath} is not a file or is a directory`);
    } catch (error: unknown) {
      // Check if error has status property (Octokit errors)
      const isOctokitError =
        error !== null &&
        typeof error === 'object' &&
        'status' in error &&
        typeof (error as { status: unknown }).status === 'number';

      if (isOctokitError && (error as { status: number }).status === 404) {
        throw new NotFoundException(`File not found: ${filePath}`);
      }
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      throw new Error(`Failed to fetch file ${filePath}: ${errorMessage}`);
    }
  }

  /**
   * Checks if a file exists in repository
   *
   * @param owner Repository owner
   * @param repo Repository name
   * @param filePath Path to file
   * @param token GitHub access token
   * @param ref Branch, tag, or commit SHA
   * @returns true if file exists, false otherwise
   */
  async fileExists(
    owner: string,
    repo: string,
    filePath: string,
    token: string,
    ref: string = 'main',
  ): Promise<boolean> {
    try {
      await this.getFileContent(owner, repo, filePath, token, ref);
      return true;
    } catch (error) {
      if (error instanceof NotFoundException) {
        return false;
      }
      // Re-throw non-404 errors
      throw error;
    }
  }

  /**
   * Creates a pull request with generated tests
   *
   * @param owner Repository owner
   * @param repo Repository name
   * @param token GitHub token
   * @param branchName Branch name for PR
   * @param title PR title
   * @param body PR description
   * @param testFilePath Path to test file
   * @param testContent Generated test content
   * @returns PR URL
   */
  async createPullRequest(
    owner: string,
    repo: string,
    token: string,
    branchName: string,
    title: string,
    body: string,
    testFilePath: string,
    testContent: string,
  ): Promise<string> {
    this.logger.log(`Creating pull request for ${owner}/${repo}`);

    const octokit = new Octokit({ auth: token });

    try {
      // Get default branch
      const { data: repoData } = await octokit.repos.get({ owner, repo });
      const defaultBranch = repoData.default_branch;

      // Get reference to default branch
      const { data: ref } = await octokit.git.getRef({
        owner,
        repo,
        ref: `heads/${defaultBranch}`,
      });

      const baseSha = ref.object.sha;

      // Create new branch
      await octokit.git.createRef({
        owner,
        repo,
        ref: `refs/heads/${branchName}`,
        sha: baseSha,
      });

      this.logger.log(`Created branch ${branchName}`);

      // Create or update test file
      let fileSha: string | undefined;
      try {
        const { data: existingFile } = await octokit.repos.getContent({
          owner,
          repo,
          path: testFilePath,
          ref: branchName,
        });
        fileSha = (existingFile as { sha: string }).sha;
      } catch {
        // File doesn't exist, will create new
        fileSha = undefined;
      }

      await octokit.repos.createOrUpdateFileContents({
        owner,
        repo,
        path: testFilePath,
        message: `test: improve coverage for ${testFilePath}`,
        content: Buffer.from(testContent).toString('base64'),
        branch: branchName,
        sha: fileSha,
      });

      this.logger.log(`Committed test file to ${branchName}`);

      // Create pull request
      const { data: pr } = await octokit.pulls.create({
        owner,
        repo,
        title,
        body,
        head: branchName,
        base: defaultBranch,
      });

      this.logger.log(`Pull request created: ${pr.html_url}`);
      return pr.html_url;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      this.logger.error(`Failed to create pull request: ${errorMessage}`);
      throw new Error(`Failed to create pull request: ${errorMessage}`);
    }
  }

  /**
   * Finds existing test file or returns default location for new test
   * Uses glob to search for existing test files matching the source filename
   *
   * @param sourceFilePath Source file path
   * @param repoPath Repository path (optional, for finding existing tests)
   * @returns Test file path
   */
  async findOrGetTestFilePath(
    sourceFilePath: string,
    repoPath?: string,
  ): Promise<string> {
    const fileName = path.basename(sourceFilePath, '.ts');

    // If repoPath provided, try to find existing test file
    if (repoPath) {
      const pattern = `**/${fileName}.{test,spec}.ts`;
      const testFiles = await glob(pattern, {
        cwd: repoPath,
        absolute: false,
        ignore: ['node_modules/**'],
      });

      if (testFiles.length > 0) {
        return testFiles[0];
      }
    }

    // Default: use __tests__ convention
    const dir = path.dirname(sourceFilePath);
    return path.join(dir, '__tests__', `${fileName}.test.ts`);
  }

  /**
   * Gets default test file path (for backward compatibility)
   * Convention: src/foo.ts -> src/__tests__/foo.test.ts
   *
   * @param sourceFilePath Source file path
   * @returns Test file path
   */
  getTestFilePath(sourceFilePath: string): string {
    const dir = path.dirname(sourceFilePath);
    const fileName = path.basename(sourceFilePath, '.ts');
    return path.join(dir, '__tests__', `${fileName}.test.ts`);
  }

  /**
   * Gets the default branch for a repository
   *
   * @param owner Repository owner
   * @param repo Repository name
   * @param token GitHub access token
   * @returns Default branch name (e.g., 'main', 'master')
   */
  async getDefaultBranch(
    owner: string,
    repo: string,
    token: string,
  ): Promise<string> {
    this.logger.log(`Fetching default branch for ${owner}/${repo}`);
    this.logger.debug(
      `[GitHub] getDefaultBranch: owner=${owner}, repo=${repo}`,
    );

    const octokit = new Octokit({ auth: token });

    try {
      const { data: repoData } = await octokit.repos.get({
        owner,
        repo,
      });

      const defaultBranch = repoData.default_branch;
      this.logger.debug(`[GitHub] getDefaultBranch: Found ${defaultBranch}`);

      return defaultBranch;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      this.logger.error(`Failed to fetch default branch: ${errorMessage}`);
      this.logger.debug(
        `[GitHub] getDefaultBranch: Error details=${error instanceof Error ? error.stack : 'no stack'}`,
      );

      // Fallback to 'main' if API call fails
      this.logger.warn(`Falling back to 'main' as default branch`);
      return 'main';
    }
  }

  // ============================================================
  // GIT OPERATIONS (Job Processing Only)
  // ============================================================

  /**
   * Clones repository to isolated temp directory
   *
   * Security:
   * - Isolated directory using deterministic hash of owner/repo
   * - Token used inline, never persisted to disk
   * - Caller responsible for cleanup via cleanup()
   *
   * @param owner Repository owner
   * @param repo Repository name
   * @param token GitHub access token
   * @param branch Branch to clone (default: main)
   * @param repoHash Optional hash ID for directory name (if not provided, generates UUID)
   * @returns Path to cloned repository
   */
  async cloneRepository(
    owner: string,
    repo: string,
    token: string,
    branch?: string,
    repoHash?: string,
  ): Promise<string> {
    this.logger.log(
      `Cloning ${owner}/${repo}${branch ? ` (branch: ${branch})` : ' (default branch)'}`,
    );
    this.logger.debug(`[GitHub] cloneRepository: owner=${owner}, repo=${repo}`);
    this.logger.debug(
      `[GitHub] cloneRepository: branch=${branch || 'default'}`,
    );
    this.logger.debug(
      `[GitHub] cloneRepository: repoHash=${repoHash || 'none'}`,
    );
    this.logger.debug(`[GitHub] cloneRepository: token length=${token.length}`);

    // Create isolated temp directory
    // Use repo hash if provided (for analysis), otherwise UUID (for job processing)
    const dirName = repoHash
      ? `coverage-repo-${repoHash}`
      : `coverage-job-${uuidv4()}`;
    // Use ramdisk if available, otherwise fall back to os.tmpdir()
    const tempDir = path.join(this.ramdisk.getTempDir(), dirName);
    this.logger.debug(`[GitHub] cloneRepository: tempDir=${tempDir}`);
    if (this.ramdisk.isEnabled()) {
      this.logger.debug(
        `[GitHub] cloneRepository: Using RAM disk for maximum performance`,
      );
    }

    // Clean up directory if it already exists from a previous run
    this.logger.debug(
      `[GitHub] cloneRepository: Checking if directory exists...`,
    );
    try {
      await fs.access(tempDir);
      this.logger.debug(
        `[GitHub] cloneRepository: Directory exists, removing...`,
      );
      await this.cleanup(tempDir);
      this.logger.debug(`[GitHub] cloneRepository: Old directory removed`);
    } catch {
      this.logger.debug(
        `[GitHub] cloneRepository: Directory does not exist, proceeding...`,
      );
    }

    try {
      const git: SimpleGit = simpleGit();
      this.logger.debug(
        `[GitHub] cloneRepository: Building authenticated URL...`,
      );
      const authenticatedUrl = this.buildAuthenticatedUrl(owner, repo, token);
      this.logger.debug(
        `[GitHub] cloneRepository: Authenticated URL built (token redacted)`,
      );

      // Clone with depth=1 for speed (we only need current state)
      // If branch is specified, use it; otherwise git will use the default branch
      const cloneOptions: Record<string, string | null> = {
        '--depth': '1',
        '--single-branch': null,
      };

      if (branch) {
        cloneOptions['--branch'] = branch;
      }

      this.logger.debug(
        `[GitHub] cloneRepository: Clone options=${JSON.stringify(cloneOptions)}`,
      );
      this.logger.debug(`[GitHub] cloneRepository: Starting git clone...`);
      await git.clone(authenticatedUrl, tempDir, cloneOptions as any);
      this.logger.debug(`[GitHub] cloneRepository: Git clone completed`);

      this.logger.log(`Successfully cloned to ${tempDir}`);
      return tempDir;
    } catch (error) {
      // Cleanup on failure
      this.logger.debug(
        `[GitHub] cloneRepository: Clone failed, cleaning up...`,
      );
      await this.cleanup(tempDir);
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      this.logger.error(`Failed to clone repository: ${errorMessage}`);
      this.logger.debug(
        `[GitHub] cloneRepository: Error details=${error instanceof Error ? error.stack : 'no stack'}`,
      );
      throw new Error(`Failed to clone repository: ${errorMessage}`);
    }
  }

  /**
   * Creates a new branch in cloned repository
   *
   * @param repoPath Path to cloned repository
   * @param branchName New branch name
   */
  async createBranch(repoPath: string, branchName: string): Promise<void> {
    this.logger.log(`Creating branch ${branchName} in ${repoPath}`);
    this.logger.debug(`[GitHub] createBranch: repoPath=${repoPath}`);
    this.logger.debug(`[GitHub] createBranch: branchName=${branchName}`);

    try {
      const git: SimpleGit = simpleGit(repoPath);
      this.logger.debug(`[GitHub] createBranch: Git instance created`);
      this.logger.debug(`[GitHub] createBranch: Checking out local branch...`);
      await git.checkoutLocalBranch(branchName);
      this.logger.debug(`[GitHub] createBranch: Checkout completed`);
      this.logger.log(`Branch ${branchName} created`);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      this.logger.error(`Failed to create branch: ${errorMessage}`);
      this.logger.debug(
        `[GitHub] createBranch: Error details=${error instanceof Error ? error.stack : 'no stack'}`,
      );
      throw new Error(`Failed to create branch: ${errorMessage}`);
    }
  }

  /**
   * Commits and pushes changes to remote
   *
   * Security: Token used inline for push, never written to disk
   *
   * @param repoPath Path to cloned repository
   * @param filePaths Files to commit
   * @param message Commit message
   * @param branchName Branch to push to
   * @param token GitHub access token
   * @param owner Repository owner (for authenticated URL)
   * @param repo Repository name (for authenticated URL)
   */
  async commitAndPush(
    repoPath: string,
    filePaths: string[],
    message: string,
    branchName: string,
    token: string,
    owner: string,
    repo: string,
  ): Promise<void> {
    this.logger.log(`Committing and pushing to ${branchName}`);
    this.logger.debug(`[GitHub] commitAndPush: repoPath=${repoPath}`);
    this.logger.debug(
      `[GitHub] commitAndPush: filePaths=${JSON.stringify(filePaths)}`,
    );
    this.logger.debug(
      `[GitHub] commitAndPush: message=${message.split('\n')[0]}`,
    );
    this.logger.debug(`[GitHub] commitAndPush: branchName=${branchName}`);
    this.logger.debug(`[GitHub] commitAndPush: owner=${owner}`);
    this.logger.debug(`[GitHub] commitAndPush: repo=${repo}`);
    this.logger.debug(`[GitHub] commitAndPush: token length=${token.length}`);
    this.logger.debug(
      `[GitHub] commitAndPush: token (first 10 + last 4): ${token.substring(0, 10)}...${token.substring(token.length - 4)}`,
    );

    try {
      const git: SimpleGit = simpleGit(repoPath);
      this.logger.debug(`[GitHub] commitAndPush: Git instance created`);

      // Add files
      this.logger.debug(`[GitHub] commitAndPush: Adding files...`);
      await git.add(filePaths);
      this.logger.debug(`[GitHub] commitAndPush: Files added`);

      // Commit
      this.logger.debug(`[GitHub] commitAndPush: Creating commit...`);
      await git.commit(message);
      this.logger.debug(`[GitHub] commitAndPush: Commit created`);

      // Push with authenticated URL (token inline, never persisted)
      this.logger.debug(
        `[GitHub] commitAndPush: Building authenticated URL...`,
      );
      const authenticatedUrl = this.buildAuthenticatedUrl(owner, repo, token);
      this.logger.debug(
        `[GitHub] commitAndPush: Authenticated URL built (token redacted)`,
      );

      // List current remotes before adding new one
      const remotesBefore = await git.getRemotes(true);
      this.logger.debug(
        `[GitHub] commitAndPush: Current remotes BEFORE: ${JSON.stringify(remotesBefore)}`,
      );

      // Add temporary remote with authentication
      const tempRemoteName = 'temp-authenticated';
      this.logger.debug(
        `[GitHub] commitAndPush: Adding temporary remote '${tempRemoteName}'...`,
      );
      this.logger.debug(
        `[GitHub] commitAndPush: Authenticated URL (redacted): https://x-access-token:***@github.com/${owner}/${repo}.git`,
      );
      await git.addRemote(tempRemoteName, authenticatedUrl);
      this.logger.debug(`[GitHub] commitAndPush: Temporary remote added`);

      // List remotes after adding
      const remotesAfter = await git.getRemotes(true);
      this.logger.debug(
        `[GitHub] commitAndPush: Current remotes AFTER: ${JSON.stringify(remotesAfter)}`,
      );

      try {
        // Push to temporary authenticated remote (without --set-upstream to avoid origin fallback)
        this.logger.debug(
          `[GitHub] commitAndPush: Pushing to ${tempRemoteName}/${branchName}...`,
        );
        this.logger.debug(
          `[GitHub] commitAndPush: Push command: git push ${tempRemoteName} ${branchName}`,
        );
        await git.push(tempRemoteName, branchName);
        this.logger.debug(
          `[GitHub] commitAndPush: Push completed successfully`,
        );
      } finally {
        // Always remove temporary remote (security: don't leave token in git config)
        this.logger.debug(
          `[GitHub] commitAndPush: Removing temporary remote...`,
        );
        try {
          await git.removeRemote(tempRemoteName);
          this.logger.debug(`[GitHub] commitAndPush: Temporary remote removed`);
        } catch (removeError) {
          this.logger.warn(
            `[GitHub] commitAndPush: Failed to remove temporary remote: ${removeError}`,
          );
          // Continue anyway - cleanup will delete the entire directory
        }
      }

      this.logger.log(`Successfully pushed to ${branchName}`);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      this.logger.error(`Failed to commit and push: ${errorMessage}`);
      this.logger.debug(
        `[GitHub] commitAndPush: Error details=${error instanceof Error ? error.stack : 'no stack'}`,
      );
      throw new Error(`Failed to commit and push: ${errorMessage}`);
    }
  }

  /**
   * Cleans up temp directory
   * CRITICAL: Always call this in finally block
   *
   * @param tempDir Path to temp directory
   */
  async cleanup(tempDir: string): Promise<void> {
    try {
      this.logger.log(`Cleaning up ${tempDir}`);
      this.logger.debug(`[GitHub] cleanup: tempDir=${tempDir}`);
      this.logger.debug(`[GitHub] cleanup: Removing directory recursively...`);
      await fs.rm(tempDir, { recursive: true, force: true });
      this.logger.debug(`[GitHub] cleanup: Directory removed`);
      this.logger.log(`Successfully cleaned up ${tempDir}`);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      this.logger.warn(`Failed to cleanup ${tempDir}: ${errorMessage}`);
      this.logger.debug(
        `[GitHub] cleanup: Error details=${error instanceof Error ? error.stack : 'no stack'}`,
      );
      // Don't throw - cleanup failures shouldn't break the job
    }
  }

  /**
   * Builds authenticated GitHub URL
   * Token used inline, never persisted to disk or git config
   *
   * @param owner Repository owner
   * @param repo Repository name
   * @param token GitHub access token
   * @returns Authenticated clone URL
   */
  private buildAuthenticatedUrl(
    owner: string,
    repo: string,
    token: string,
  ): string {
    // If no token provided, use public HTTPS URL (works for public repos)
    if (!token || token.trim() === '') {
      return `https://github.com/${owner}/${repo}.git`;
    }
    // Format: https://x-access-token:TOKEN@github.com/owner/repo.git
    return `https://x-access-token:${token}@github.com/${owner}/${repo}.git`;
  }
}
