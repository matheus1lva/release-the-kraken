import { ImprovementJob } from '../entities/improvement-job.entity';
import { JobStatus } from '../enums/job-status.enum';

/**
 * ImprovementJob Repository Interface (Port - Hexagonal Architecture)
 *
 * Domain-level abstraction for ImprovementJob persistence.
 * Infrastructure layer implements this interface.
 *
 * Why this is here (DDD):
 * - Domain defines the contract (dependency inversion)
 * - Infrastructure provides implementation
 * - Business logic never depends on database details
 */
export interface IImprovementJobRepository {
  /**
   * Saves an improvement job to persistence
   * @param job ImprovementJob domain entity
   */
  save(job: ImprovementJob): Promise<void>;

  /**
   * Finds an improvement job by ID
   * @param id Job ID
   * @returns ImprovementJob entity or null if not found
   */
  findById(id: string): Promise<ImprovementJob | null>;

  /**
   * Finds all improvement jobs
   * @returns Array of all ImprovementJob entities
   */
  findAll(): Promise<ImprovementJob[]>;

  /**
   * Finds jobs by repository ID
   * @param repositoryId Repository ID
   * @returns Array of ImprovementJob entities for the repository
   */
  findByRepositoryId(repositoryId: string): Promise<ImprovementJob[]>;

  /**
   * Finds the latest job for a repository
   * @param repositoryId Repository ID
   * @returns Latest ImprovementJob entity or null
   */
  findLatestByRepositoryId(
    repositoryId: string,
  ): Promise<ImprovementJob | null>;

  /**
   * Finds jobs by status
   * @param status Job status to filter by
   * @returns Array of ImprovementJob entities with given status
   */
  findByStatus(status: JobStatus): Promise<ImprovementJob[]>;

  /**
   * Finds pending jobs (not started yet)
   * @returns Array of pending ImprovementJob entities
   */
  findPending(): Promise<ImprovementJob[]>;

  /**
   * Finds running jobs (currently being processed)
   * @returns Array of running ImprovementJob entities
   */
  findRunning(): Promise<ImprovementJob[]>;

  /**
   * Deletes an improvement job by ID
   * @param id Job ID
   */
  delete(id: string): Promise<void>;
}
