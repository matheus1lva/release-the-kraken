import { CoverageFile } from '../entities/coverage-file.entity';

/**
 * CoverageFile Repository Interface (Port - Hexagonal Architecture)
 *
 * Domain-level abstraction for CoverageFile persistence.
 * Infrastructure layer implements this interface.
 *
 * Why this is here (DDD):
 * - Domain defines the contract (dependency inversion)
 * - Infrastructure provides implementation
 * - Business logic never depends on database details
 */
export interface ICoverageFileRepository {
  /**
   * Saves a coverage file to persistence
   * @param file CoverageFile domain entity
   */
  save(file: CoverageFile): Promise<void>;

  /**
   * Saves multiple coverage files
   * @param files Array of CoverageFile entities
   */
  saveAll(files: CoverageFile[]): Promise<void>;

  /**
   * Finds a coverage file by ID
   * @param id CoverageFile ID
   * @returns CoverageFile entity or null if not found
   */
  findById(id: string): Promise<CoverageFile | null>;

  /**
   * Finds all coverage files for a repository
   * @param repositoryId Repository ID
   * @returns Array of CoverageFile entities
   */
  findByRepositoryId(repositoryId: string): Promise<CoverageFile[]>;

  /**
   * Finds coverage files below a threshold
   * @param repositoryId Repository ID
   * @param threshold Coverage threshold (default 80%)
   * @returns Array of CoverageFile entities below threshold
   */
  findBelowThreshold(
    repositoryId: string,
    threshold?: number,
  ): Promise<CoverageFile[]>;

  /**
   * Deletes all coverage files for a repository
   * @param repositoryId Repository ID
   */
  deleteByRepositoryId(repositoryId: string): Promise<void>;
}
