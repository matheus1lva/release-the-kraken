/**
 * Test Generation Context
 * Contains all information needed to generate tests for a file
 */
export interface TestGenerationContext {
  sourceFilePath: string;
  sourceContent: string;
  existingTestContent?: string;
  uncoveredLines?: number[];
  projectContext?: string;

  /**
   * Optional path to cloned repository (for hybrid approach)
   * When provided, AI can access full project context
   * Used only for job processing (not analysis)
   */
  repoPath?: string;

  /**
   * Optional job ID for violation monitoring and security tracking
   * When provided, sandbox violations will be monitored and logged
   */
  jobId?: string;
}

/**
 * Generated Test Result
 * Result from AI test generation
 */
export interface GeneratedTestResult {
  testContent: string;
  executionTime: number;
  metadata?: {
    model?: string;
    tokensUsed?: number;
    confidence?: number;
  };
}

/**
 * AI Provider Interface (Port - Hexagonal Architecture)
 *
 * This is a domain-level abstraction for AI test generation.
 * Infrastructure layer implements this interface.
 *
 * Why this is here (DDD):
 * - Domain defines the contract (dependency inversion)
 * - Infrastructure provides implementation
 * - Easy to swap AI providers
 * - Testable with mocks
 */
export interface IAIProvider {
  /**
   * Generates tests for a source file
   * @param context Test generation context
   * @returns Generated test content and metadata
   */
  generateTests(context: TestGenerationContext): Promise<GeneratedTestResult>;

  /**
   * Validates generated test content has required structure
   * @param testContent Generated test code
   * @returns true if valid, false otherwise
   */
  validateTests(testContent: string): boolean;

  /**
   * Gets the name of the AI provider
   * @returns Provider name (e.g., 'claude-cli', 'openai')
   */
  getName(): string;
}
