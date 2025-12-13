import { ImprovementJob } from '../../../domain/entities/improvement-job.entity';
import { ImprovementJobOrmEntity } from '../entities/improvement-job.orm-entity';

/**
 * Mapper between ImprovementJob domain entity and ORM entity
 */
export class ImprovementJobMapper {
  /**
   * Converts ORM entity to domain entity
   */
  static toDomain(orm: ImprovementJobOrmEntity): ImprovementJob {
    const job = new ImprovementJob(
      orm.id,
      orm.status,
      orm.fileId,
      orm.repositoryId,
      orm.prUrl,
      orm.error,
      orm.progress,
    );

    // Restore timestamps from ORM
    job.createdAt = orm.createdAt;
    job.startedAt = orm.startedAt;
    job.completedAt = orm.completedAt;

    return job;
  }

  /**
   * Converts domain entity to ORM entity
   */
  static toOrm(domain: ImprovementJob): ImprovementJobOrmEntity {
    const orm = new ImprovementJobOrmEntity();
    orm.id = domain.id;
    orm.status = domain.status;
    orm.fileId = domain.fileId;
    orm.repositoryId = domain.repositoryId;
    orm.prUrl = domain.prUrl;
    orm.error = domain.error;
    orm.progress = domain.progress;
    orm.createdAt = domain.createdAt;
    orm.startedAt = domain.startedAt;
    orm.completedAt = domain.completedAt;
    return orm;
  }

  /**
   * Updates ORM entity from domain entity
   */
  static updateOrm(domain: ImprovementJob, orm: ImprovementJobOrmEntity): void {
    orm.status = domain.status;
    orm.prUrl = domain.prUrl;
    orm.error = domain.error;
    orm.progress = domain.progress;
    orm.startedAt = domain.startedAt;
    orm.completedAt = domain.completedAt;
  }
}
