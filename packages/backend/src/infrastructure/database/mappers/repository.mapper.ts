import { Repository } from '../../../domain/entities/repository.entity';
import { RepositoryOrmEntity } from '../entities/repository.orm-entity';

/**
 * Mapper between Repository domain entity and ORM entity
 */
export class RepositoryMapper {
  /**
   * Converts ORM entity to domain entity
   */
  static toDomain(orm: RepositoryOrmEntity): Repository {
    return new Repository(
      orm.id,
      orm.url,
      orm.owner,
      orm.name,
      orm.defaultBranch,
    );
  }

  /**
   * Converts domain entity to ORM entity
   */
  static toOrm(domain: Repository): RepositoryOrmEntity {
    const orm = new RepositoryOrmEntity();
    orm.id = domain.id;
    orm.url = domain.url;
    orm.owner = domain.owner;
    orm.name = domain.name;
    orm.defaultBranch = domain.defaultBranch;
    return orm;
  }

  /**
   * Updates ORM entity from domain entity
   */
  static updateOrm(domain: Repository, orm: RepositoryOrmEntity): void {
    orm.url = domain.url;
    orm.owner = domain.owner;
    orm.name = domain.name;
    orm.defaultBranch = domain.defaultBranch;
  }
}
