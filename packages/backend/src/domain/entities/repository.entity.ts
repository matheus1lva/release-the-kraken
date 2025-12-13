import { createHash } from 'node:crypto';

/**
 * Repository domain entity
 * Represents a GitHub repository being analyzed
 */
export class Repository {
  constructor(
    public id: string,
    public url: string,
    public owner: string,
    public name: string,
    public defaultBranch: string = 'main',
  ) {}

  /**
   * Parse GitHub URL to extract owner and repository name
   */
  static fromUrl(
    url: string,
  ): Pick<Repository, 'url' | 'owner' | 'name' | 'defaultBranch'> {
    // Support formats:
    // - https://github.com/owner/repo
    // - https://github.com/owner/repo.git
    // - git@github.com:owner/repo.git

    const httpsMatch = url.match(/github\.com[/:]([^/]+)\/([^/.]+)/);

    if (!httpsMatch) {
      throw new Error('Invalid GitHub URL format');
    }

    const owner = httpsMatch[1];
    const name = httpsMatch[2];

    if (!owner || !name) {
      throw new Error('Invalid GitHub URL format');
    }

    return {
      url: url.replace(/\.git$/, ''),
      owner,
      name,
      defaultBranch: 'main',
    };
  }

  /**
   * Validates if the repository URL is valid for analysis
   */
  isValidForAnalysis(): boolean {
    return (
      this.url.includes('github.com') &&
      this.owner.length > 0 &&
      this.name.length > 0
    );
  }

  /**
   * Gets the full repository identifier (owner/name)
   */
  getFullName(): string {
    return `${this.owner}/${this.name}`;
  }

  /**
   * Generates a deterministic hash-based ID from owner/name
   * This prevents collisions and ensures the same repo always gets the same ID
   *
   * @param owner Repository owner (username or organization)
   * @param name Repository name
   * @returns SHA-256 hash (first 16 characters for readability)
   */
  static generateId(owner: string, name: string): string {
    const input = `${owner}/${name}`.toLowerCase();
    const hash = createHash('sha256').update(input).digest('hex');
    // Return first 16 chars for readability while keeping collision probability extremely low
    return hash.substring(0, 16);
  }
}
