import { Repository } from '../entities/repository.entity';

describe('Repository Entity', () => {
  describe('constructor', () => {
    it('should create a repository with all properties', () => {
      const repo = new Repository(
        'abc123',
        'https://github.com/owner/repo',
        'owner',
        'repo',
        'main',
      );

      expect(repo.id).toBe('abc123');
      expect(repo.url).toBe('https://github.com/owner/repo');
      expect(repo.owner).toBe('owner');
      expect(repo.name).toBe('repo');
      expect(repo.defaultBranch).toBe('main');
    });

    it('should use main as default branch when not specified', () => {
      const repo = new Repository(
        'abc123',
        'https://github.com/owner/repo',
        'owner',
        'repo',
      );

      expect(repo.defaultBranch).toBe('main');
    });
  });

  describe('fromUrl', () => {
    it('should parse HTTPS GitHub URL', () => {
      const result = Repository.fromUrl('https://github.com/facebook/react');

      expect(result.owner).toBe('facebook');
      expect(result.name).toBe('react');
      expect(result.url).toBe('https://github.com/facebook/react');
      expect(result.defaultBranch).toBe('main');
    });

    it('should parse HTTPS GitHub URL with .git extension', () => {
      const result = Repository.fromUrl(
        'https://github.com/facebook/react.git',
      );

      expect(result.owner).toBe('facebook');
      expect(result.name).toBe('react');
      expect(result.url).toBe('https://github.com/facebook/react');
    });

    it('should parse SSH GitHub URL', () => {
      const result = Repository.fromUrl('git@github.com:facebook/react.git');

      expect(result.owner).toBe('facebook');
      expect(result.name).toBe('react');
    });

    it('should throw error for invalid URL', () => {
      expect(() => Repository.fromUrl('https://gitlab.com/owner/repo')).toThrow(
        'Invalid GitHub URL format',
      );
    });

    it('should throw error for malformed URL', () => {
      expect(() => Repository.fromUrl('not-a-url')).toThrow(
        'Invalid GitHub URL format',
      );
    });

    it('should handle URLs with nested paths', () => {
      const result = Repository.fromUrl('https://github.com/org/repo');

      expect(result.owner).toBe('org');
      expect(result.name).toBe('repo');
    });
  });

  describe('isValidForAnalysis', () => {
    it('should return true for valid GitHub repository', () => {
      const repo = new Repository(
        'abc123',
        'https://github.com/owner/repo',
        'owner',
        'repo',
        'main',
      );

      expect(repo.isValidForAnalysis()).toBe(true);
    });

    it('should return false for empty owner', () => {
      const repo = new Repository(
        'abc123',
        'https://github.com//repo',
        '',
        'repo',
        'main',
      );

      expect(repo.isValidForAnalysis()).toBe(false);
    });

    it('should return false for empty name', () => {
      const repo = new Repository(
        'abc123',
        'https://github.com/owner/',
        'owner',
        '',
        'main',
      );

      expect(repo.isValidForAnalysis()).toBe(false);
    });

    it('should return false for non-GitHub URL', () => {
      const repo = new Repository(
        'abc123',
        'https://gitlab.com/owner/repo',
        'owner',
        'repo',
        'main',
      );

      expect(repo.isValidForAnalysis()).toBe(false);
    });
  });

  describe('getFullName', () => {
    it('should return owner/name format', () => {
      const repo = new Repository(
        'abc123',
        'https://github.com/facebook/react',
        'facebook',
        'react',
        'main',
      );

      expect(repo.getFullName()).toBe('facebook/react');
    });
  });

  describe('generateId', () => {
    it('should generate deterministic ID from owner/name', () => {
      const id1 = Repository.generateId('facebook', 'react');
      const id2 = Repository.generateId('facebook', 'react');

      expect(id1).toBe(id2);
      expect(id1).toHaveLength(16);
    });

    it('should generate different IDs for different repos', () => {
      const id1 = Repository.generateId('facebook', 'react');
      const id2 = Repository.generateId('google', 'angular');

      expect(id1).not.toBe(id2);
    });

    it('should be case insensitive', () => {
      const id1 = Repository.generateId('Facebook', 'React');
      const id2 = Repository.generateId('facebook', 'react');

      expect(id1).toBe(id2);
    });

    it('should generate valid hex string', () => {
      const id = Repository.generateId('owner', 'repo');

      expect(id).toMatch(/^[0-9a-f]{16}$/);
    });
  });
});
