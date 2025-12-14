import { GitHubUrl } from '../value-objects/github-url.vo';

describe('GitHubUrl Value Object', () => {
  describe('create', () => {
    it('should parse HTTPS URL', () => {
      const url = GitHubUrl.create('https://github.com/facebook/react');

      expect(url.getOwner()).toBe('facebook');
      expect(url.getName()).toBe('react');
      expect(url.getUrl()).toBe('https://github.com/facebook/react');
    });

    it('should parse HTTPS URL with .git extension', () => {
      const url = GitHubUrl.create('https://github.com/facebook/react.git');

      expect(url.getOwner()).toBe('facebook');
      expect(url.getName()).toBe('react');
      expect(url.getUrl()).toBe('https://github.com/facebook/react');
    });

    it('should parse SSH URL', () => {
      const url = GitHubUrl.create('git@github.com:facebook/react.git');

      expect(url.getOwner()).toBe('facebook');
      expect(url.getName()).toBe('react');
    });

    it('should throw error for non-GitHub URL', () => {
      expect(() => GitHubUrl.create('https://gitlab.com/owner/repo')).toThrow(
        'Invalid GitHub URL',
      );
    });

    it('should throw error for malformed URL', () => {
      expect(() => GitHubUrl.create('not-a-url')).toThrow('Invalid GitHub URL');
    });
  });

  describe('fromOwnerAndName', () => {
    it('should create URL from owner and name', () => {
      const url = GitHubUrl.fromOwnerAndName('facebook', 'react');

      expect(url.getOwner()).toBe('facebook');
      expect(url.getName()).toBe('react');
      expect(url.getUrl()).toBe('https://github.com/facebook/react');
    });

    it('should throw error for empty owner', () => {
      expect(() => GitHubUrl.fromOwnerAndName('', 'react')).toThrow(
        'Owner and name are required',
      );
    });

    it('should throw error for empty name', () => {
      expect(() => GitHubUrl.fromOwnerAndName('facebook', '')).toThrow(
        'Owner and name are required',
      );
    });
  });

  describe('isValid', () => {
    it('should return true for valid GitHub URLs', () => {
      expect(GitHubUrl.isValid('https://github.com/owner/repo')).toBe(true);
      expect(GitHubUrl.isValid('https://github.com/owner/repo.git')).toBe(true);
      expect(GitHubUrl.isValid('git@github.com:owner/repo.git')).toBe(true);
    });

    it('should return false for invalid URLs', () => {
      expect(GitHubUrl.isValid('https://gitlab.com/owner/repo')).toBe(false);
      expect(GitHubUrl.isValid('not-a-url')).toBe(false);
      expect(GitHubUrl.isValid('')).toBe(false);
    });
  });

  describe('getFullName', () => {
    it('should return owner/name format', () => {
      const url = GitHubUrl.create('https://github.com/facebook/react');

      expect(url.getFullName()).toBe('facebook/react');
    });
  });

  describe('getCloneUrl', () => {
    it('should return HTTPS clone URL', () => {
      const url = GitHubUrl.create('https://github.com/facebook/react');

      expect(url.getCloneUrl()).toBe('https://github.com/facebook/react.git');
    });
  });

  describe('getSshUrl', () => {
    it('should return SSH clone URL', () => {
      const url = GitHubUrl.create('https://github.com/facebook/react');

      expect(url.getSshUrl()).toBe('git@github.com:facebook/react.git');
    });
  });

  describe('getApiUrl', () => {
    it('should return GitHub API URL', () => {
      const url = GitHubUrl.create('https://github.com/facebook/react');

      expect(url.getApiUrl()).toBe(
        'https://api.github.com/repos/facebook/react',
      );
    });
  });

  describe('equals', () => {
    it('should return true for same URL', () => {
      const a = GitHubUrl.create('https://github.com/facebook/react');
      const b = GitHubUrl.create('https://github.com/facebook/react.git');

      expect(a.equals(b)).toBe(true);
    });

    it('should return false for different URLs', () => {
      const a = GitHubUrl.create('https://github.com/facebook/react');
      const b = GitHubUrl.create('https://github.com/google/angular');

      expect(a.equals(b)).toBe(false);
    });
  });

  describe('toString', () => {
    it('should return normalized URL', () => {
      const url = GitHubUrl.create('https://github.com/facebook/react.git');

      expect(url.toString()).toBe('https://github.com/facebook/react');
    });
  });
});
