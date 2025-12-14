/**
 * GitHubUrl Value Object
 *
 * Encapsulates GitHub URL parsing, validation, and normalization.
 * Immutable value object - value cannot change after creation.
 *
 * DDD Value Object characteristics:
 * - Immutable
 * - No identity (compared by value)
 * - Self-validating
 * - Encapsulates domain logic
 */
export class GitHubUrl {
  private readonly url: string;
  private readonly owner: string;
  private readonly name: string;

  /**
   * Supported URL formats
   */
  static readonly SUPPORTED_FORMATS = [
    'https://github.com/owner/repo',
    'https://github.com/owner/repo.git',
    'git@github.com:owner/repo.git',
  ];

  private constructor(url: string, owner: string, name: string) {
    this.url = url;
    this.owner = owner;
    this.name = name;
  }

  /**
   * Creates a GitHubUrl from a raw URL string
   * @param rawUrl GitHub URL in any supported format
   * @returns GitHubUrl instance
   * @throws Error if URL is invalid
   */
  static create(rawUrl: string): GitHubUrl {
    const parsed = GitHubUrl.parse(rawUrl);
    if (!parsed) {
      throw new Error(
        `Invalid GitHub URL: ${rawUrl}. Supported formats: ${GitHubUrl.SUPPORTED_FORMATS.join(', ')}`,
      );
    }
    return new GitHubUrl(parsed.normalizedUrl, parsed.owner, parsed.name);
  }

  /**
   * Creates a GitHubUrl from owner and name
   * @param owner Repository owner
   * @param name Repository name
   * @returns GitHubUrl instance
   */
  static fromOwnerAndName(owner: string, name: string): GitHubUrl {
    if (!owner || !name) {
      throw new Error('Owner and name are required');
    }
    const url = `https://github.com/${owner}/${name}`;
    return new GitHubUrl(url, owner, name);
  }

  /**
   * Validates if a string is a valid GitHub URL
   */
  static isValid(url: string): boolean {
    return GitHubUrl.parse(url) !== null;
  }

  /**
   * Parses a GitHub URL and extracts components
   * @returns Parsed components or null if invalid
   */
  private static parse(
    url: string,
  ): { normalizedUrl: string; owner: string; name: string } | null {
    // Support formats:
    // - https://github.com/owner/repo
    // - https://github.com/owner/repo.git
    // - git@github.com:owner/repo.git
    const httpsMatch = url.match(/github\.com[/:]([^/]+)\/([^/.]+)/);

    if (!httpsMatch) {
      return null;
    }

    const owner = httpsMatch[1];
    const name = httpsMatch[2];

    if (!owner || !name) {
      return null;
    }

    // Normalize to HTTPS URL without .git extension
    const normalizedUrl = `https://github.com/${owner}/${name}`;

    return { normalizedUrl, owner, name };
  }

  /**
   * Gets the normalized URL (HTTPS format without .git)
   */
  getUrl(): string {
    return this.url;
  }

  /**
   * Gets the repository owner
   */
  getOwner(): string {
    return this.owner;
  }

  /**
   * Gets the repository name
   */
  getName(): string {
    return this.name;
  }

  /**
   * Gets the full repository identifier (owner/name)
   */
  getFullName(): string {
    return `${this.owner}/${this.name}`;
  }

  /**
   * Gets the clone URL (HTTPS format)
   */
  getCloneUrl(): string {
    return `${this.url}.git`;
  }

  /**
   * Gets the SSH clone URL
   */
  getSshUrl(): string {
    return `git@github.com:${this.owner}/${this.name}.git`;
  }

  /**
   * Gets the API URL for this repository
   */
  getApiUrl(): string {
    return `https://api.github.com/repos/${this.owner}/${this.name}`;
  }

  /**
   * Value equality comparison
   */
  equals(other: GitHubUrl): boolean {
    return this.url === other.url;
  }

  /**
   * String representation
   */
  toString(): string {
    return this.url;
  }
}
