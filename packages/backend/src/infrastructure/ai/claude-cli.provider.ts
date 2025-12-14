import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  IAIProvider,
  TestGenerationContext,
  GeneratedTestResult,
} from '../../domain/ports/ai-provider.interface';
import { EnhancedSandboxService } from './enhanced-sandbox.service';
import { WorkspaceService } from './workspace.service';

/**
 * Claude CLI Provider (Infrastructure Layer)
 * Implements IAIProvider interface using Claude CLI
 *
 * HYBRID SUPPORT:
 * - If repoPath provided: Claude CLI runs with full repo context (better quality)
 * - If no repoPath: Standalone mode (API-only, less context)
 *
 * Workflow (with cloned repo):
 * 1. Use cloned repo as workspace (full project context)
 * 2. Execute Claude CLI with access to entire codebase
 * 3. Extract and validate test content
 * 4. Caller responsible for cleanup
 *
 * Workflow (standalone):
 * 1. Create isolated workspace
 * 2. Write source file to workspace
 * 3. Execute Claude CLI in sandboxed environment
 * 4. Extract and validate test content
 * 5. Cleanup workspace
 *
 * Security:
 * - Workspace isolation (per job when using repoPath)
 * - Enhanced OS-level sandboxing (Anthropic Sandbox Runtime)
 * - Filesystem restrictions (deny ~/.ssh, allow workspace only)
 * - Network filtering (allow only Anthropic API + GitHub)
 * - API key passed via environment variable
 * - Guaranteed cleanup (finally block in standalone mode)
 * - Real-time violation monitoring and auto-termination
 */
@Injectable()
export class ClaudeCLIProvider implements IAIProvider {
  private readonly logger = new Logger(ClaudeCLIProvider.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly sandbox: EnhancedSandboxService,
    private readonly workspace: WorkspaceService,
  ) {}

  getName(): string {
    return 'claude-cli';
  }

  /**
   * Generates tests using Claude CLI
   *
   * HYBRID APPROACH:
   * - If repoPath provided: Use cloned repo as workspace (full context)
   * - If no repoPath: Create isolated workspace (standalone mode)
   *
   * @param context Test generation context
   * @returns Generated test result
   * @throws Error if generation fails
   */
  async generateTests(
    context: TestGenerationContext,
  ): Promise<GeneratedTestResult> {
    const startTime = Date.now();

    // HYBRID: Use cloned repo if available, otherwise create workspace
    if (context.repoPath) {
      return this.generateTestsWithRepo(context, startTime);
    } else {
      return this.generateTestsStandalone(context, startTime);
    }
  }

  /**
   * Generates tests with full repository context (HYBRID MODE - Job Processing)
   * Uses cloned repository as workspace for better AI context
   *
   * @param context Test generation context with repoPath
   * @param startTime Start timestamp for metrics
   * @returns Generated test result
   * @private
   */
  private async generateTestsWithRepo(
    context: TestGenerationContext,
    startTime: number,
  ): Promise<GeneratedTestResult> {
    const repoPath = context.repoPath!;

    this.logger.log(
      `Generating tests for ${context.sourceFilePath} with full repo context`,
    );
    this.logger.debug(`[ClaudeCLI] Repository path: ${repoPath}`);
    this.logger.debug(
      `[ClaudeCLI] Source file path: ${context.sourceFilePath}`,
    );
    this.logger.debug(
      `[ClaudeCLI] Has existing tests: ${!!context.existingTestContent}`,
    );
    this.logger.debug(
      `[ClaudeCLI] Uncovered lines: ${context.uncoveredLines?.join(', ') || 'none'}`,
    );

    // Build prompt for Claude
    const prompt = this.buildPrompt(context);
    this.logger.debug(`[ClaudeCLI] Prompt length: ${prompt.length} characters`);
    this.logger.verbose(`[ClaudeCLI] Full prompt:\n${prompt}`);

    // Execute Claude CLI with repo as working directory
    // Claude can see entire codebase for better context
    this.logger.debug(`[ClaudeCLI] Executing Claude CLI in repo context`);
    this.logger.debug(`[ClaudeCLI] Timeout: 120000ms (2 minutes)`);

    const result = await this.sandbox.executeCLI(
      {
        command: 'claude',
        args: this.buildCLIArgs(prompt),
        workspaceId: 'cloned-repo', // For logging only
        workspacePath: repoPath, // Claude CLI runs with full repo context
        timeout: 120000, // 2 minutes (more context = potentially slower)
        env: {}, // Claude uses apiKeyHelper from .claude/settings.json
      },
    );

    this.logger.debug(`[ClaudeCLI] CLI execution completed`);
    this.logger.debug(`[ClaudeCLI] Exit code: ${result.exitCode}`);
    this.logger.debug(`[ClaudeCLI] Stdout length: ${result.stdout.length} bytes`);
    this.logger.debug(`[ClaudeCLI] Stderr length: ${result.stderr.length} bytes`);
    if (result.stderr) {
      this.logger.debug(`[ClaudeCLI] Stderr content:\n${result.stderr}`);
    }

    // Extract test content from CLI output
    this.logger.debug(`[ClaudeCLI] Extracting test content from CLI output`);
    const testContent = this.extractTestContent(result.stdout);
    this.logger.debug(`[ClaudeCLI] Extracted test content length: ${testContent.length} characters`);
    this.logger.verbose(`[ClaudeCLI] Extracted test content:\n${testContent}`);

    // Validate generated tests
    this.logger.debug(`[ClaudeCLI] Validating generated tests`);
    if (!this.validateTests(testContent)) {
      this.logger.error(`[ClaudeCLI] Validation failed for generated tests`);
      throw new Error(
        'Generated tests failed validation: missing required structure',
      );
    }
    this.logger.debug(`[ClaudeCLI] Validation passed`);

    const executionTime = Date.now() - startTime;

    this.logger.log(
      `Successfully generated tests with repo context in ${executionTime}ms`,
    );
    this.logger.debug(`[ClaudeCLI] Total execution time: ${executionTime}ms`);

    return {
      testContent,
      executionTime,
      metadata: {
        model: 'claude-3-sonnet',
        confidence: 0.9, // Higher confidence with full context
      },
    };
  }

  /**
   * Generates tests in standalone mode (no repository context)
   * Creates isolated workspace - used when no repo is cloned
   *
   * @param context Test generation context
   * @param startTime Start timestamp for metrics
   * @returns Generated test result
   * @private
   */
  private async generateTestsStandalone(
    context: TestGenerationContext,
    startTime: number,
  ): Promise<GeneratedTestResult> {
    // 1. Create isolated workspace
    const workspaceId = await this.workspace.create();

    try {
      // 2. Write source file to workspace
      await this.workspace.writeFile(
        workspaceId,
        context.sourceFilePath,
        context.sourceContent,
      );

      // 3. Write existing tests if they exist (for context)
      if (context.existingTestContent) {
        const testFilePath = this.getTestFilePath(context.sourceFilePath);
        await this.workspace.writeFile(
          workspaceId,
          testFilePath,
          context.existingTestContent,
        );
      }

      // 4. Build prompt for Claude
      const prompt = this.buildPrompt(context);

      // 5. Execute Claude CLI in sandbox
      this.logger.log(
        `Generating tests for ${context.sourceFilePath} (standalone mode)`,
      );

      const result = await this.sandbox.executeCLI(
        {
          command: 'claude',
          args: this.buildCLIArgs(prompt),
          workspaceId,
          workspacePath: this.workspace.getPath(workspaceId),
          timeout: 90000, // 90 seconds for AI generation
          env: {}, // Claude uses apiKeyHelper from .claude/settings.json
        },
      );

      // 6. Extract test content from CLI output
      const testContent = this.extractTestContent(result.stdout);

      // 7. Validate generated tests
      if (!this.validateTests(testContent)) {
        throw new Error(
          'Generated tests failed validation: missing required structure',
        );
      }

      const executionTime = Date.now() - startTime;

      this.logger.log(
        `Successfully generated tests (standalone) in ${executionTime}ms`,
      );

      return {
        testContent,
        executionTime,
        metadata: {
          model: 'claude-3-sonnet',
          confidence: 0.85,
        },
      };
    } finally {
      // 8. ALWAYS cleanup workspace (security + disk space)
      await this.workspace.cleanup(workspaceId);
    }
  }

  /**
   * Validates generated test content
   * Checks for required Jest structure: describe, it/test, expect
   *
   * @param testContent Generated test code
   * @returns true if valid
   */
  validateTests(testContent: string): boolean {
    const hasDescribe = testContent.includes('describe(');
    const hasTest =
      testContent.includes('it(') || testContent.includes('test(');
    const hasExpect = testContent.includes('expect(');

    if (!hasDescribe) {
      this.logger.warn('Generated tests missing describe() block');
    }
    if (!hasTest) {
      this.logger.warn('Generated tests missing it() or test() blocks');
    }
    if (!hasExpect) {
      this.logger.warn('Generated tests missing expect() assertions');
    }

    return hasDescribe && hasTest && hasExpect;
  }

  /**
   * Builds prompt for Claude CLI
   *
   * @param context Test generation context
   * @returns Prompt string
   * @private
   */
  private buildPrompt(context: TestGenerationContext): string {
    let prompt = `Read the file ${context.sourceFilePath} and generate comprehensive Jest tests for it.

Requirements:
- Use Jest framework with TypeScript
- Write comprehensive tests covering all functions and methods
- Include edge cases and error scenarios
- Use meaningful test descriptions
- Follow Jest best practices
- Import necessary dependencies from the source file
`;

    if (context.uncoveredLines && context.uncoveredLines.length > 0) {
      prompt += `\nFocus especially on covering these untested lines: ${context.uncoveredLines.join(', ')}`;
    }

    if (context.existingTestContent) {
      prompt += `\n\nExisting tests are already present. Expand on them to improve coverage.`;
    }

    prompt += `\n\nIMPORTANT: Respond with ONLY the complete test file content in TypeScript. Do not include explanations or markdown code blocks, just the raw test code starting with import statements.`;

    return prompt;
  }

  /**
   * Builds CLI arguments for Claude
   *
   * @param prompt Prompt string
   * @param filePath Source file path (not used - Claude will read via Read tool)
   * @returns Array of CLI arguments
   * @private
   */
  private buildCLIArgs(prompt: string): string[] {
    return [
      '--print', // Non-interactive mode
      '--output-format',
      'text', // Request text output (valid option: text, json, stream-json)
      prompt,
    ];
  }

  /**
   * Extracts test content from Claude CLI output
   * Handles both raw output and markdown-wrapped code
   *
   * @param cliOutput Raw output from Claude CLI
   * @returns Extracted test content
   * @private
   */
  private extractTestContent(cliOutput: string): string {
    // Try to extract from markdown code block first
    const codeBlockMatch = cliOutput.match(/```typescript\n([\s\S]*?)\n```/);
    if (codeBlockMatch) {
      return codeBlockMatch[1].trim();
    }

    // Try generic code block
    const genericCodeMatch = cliOutput.match(/```\n([\s\S]*?)\n```/);
    if (genericCodeMatch) {
      return genericCodeMatch[1].trim();
    }

    // Otherwise return text output (Claude should give us text with --output-format text)
    return cliOutput.trim();
  }

  /**
   * Gets test file path from source file path
   *
   * @param sourceFilePath Source file path
   * @returns Test file path
   * @private
   */
  private getTestFilePath(sourceFilePath: string): string {
    const parts = sourceFilePath.split('/');
    const fileName = parts[parts.length - 1].replace('.ts', '');
    const dir = parts.slice(0, -1).join('/');
    return dir
      ? `${dir}/__tests__/${fileName}.test.ts`
      : `__tests__/${fileName}.test.ts`;
  }
}
