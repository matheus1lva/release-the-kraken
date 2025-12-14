import { Repository } from '../entities/repository.entity';

/**
 * Repository Interface (Port - Hexagonal Architecture)
 *
 * Domain-level abstraction for Repository persistence.
 * Infrastructure layer implements this interface.
 *
 * Why this is here (DDD):
 * - Domain defines the contract (dependency inversion)
 * - Infrastructure provides implementation (TypeORM, etc.)
 * - Business logic never depends on database details
 * - Easy to swap storage backends
 * - Testable with in-memory implementations
 */
export interface IRepositoryRepository {
  /**
   * Saves a repository to persistence
   * @param repository Repository domain entity
   */
  save(repository: Repository): Promise<void>;

  /**
   * Finds a repository by ID
   * @param id Repository ID
   * @returns Repository entity or null if not found
   */
  findById(id: string): Promise<Repository | null>;

  /**
   * Finds a repository by URL
   * @param url Repository URL
   * @returns Repository entity or null if not found
   */
  findByUrl(url: string): Promise<Repository | null>;

  /**
   * Finds all repositories
   * @returns Array of all repository entities
   */
  findAll(): Promise<Repository[]>;

  /**
   * Deletes a repository by ID
   * @param id Repository ID
   */
  delete(id: string): Promise<void>;

  /**
   * Checks if a repository exists
   * @param id Repository ID
   * @returns true if exists
   */
  exists(id: string): Promise<boolean>;
}
