import { CoverageFile } from '../../../domain/entities/coverage-file.entity';
import { CoverageFileOrmEntity } from '../entities/coverage-file.orm-entity';

/**
 * Mapper between CoverageFile domain entity and ORM entity
 */
export class CoverageFileMapper {
  /**
   * Converts ORM entity to domain entity
   */
  static toDomain(orm: CoverageFileOrmEntity): CoverageFile {
    return new CoverageFile(
      orm.id,
      orm.filePath,
      Number(orm.coveragePercentage),
      orm.uncoveredLines || [],
      orm.repositoryId,
      orm.totalLines,
      orm.coveredLines,
    );
  }

  /**
   * Converts domain entity to ORM entity
   */
  static toOrm(domain: CoverageFile): CoverageFileOrmEntity {
    const orm = new CoverageFileOrmEntity();
    orm.id = domain.id;
    orm.filePath = domain.filePath;
    orm.coveragePercentage = domain.coveragePercentage;
    orm.uncoveredLines = domain.uncoveredLines;
    orm.repositoryId = domain.repositoryId;
    orm.totalLines = domain.totalLines;
    orm.coveredLines = domain.coveredLines;
    return orm;
  }

  /**
   * Updates ORM entity from domain entity
   */
  static updateOrm(domain: CoverageFile, orm: CoverageFileOrmEntity): void {
    orm.filePath = domain.filePath;
    orm.coveragePercentage = domain.coveragePercentage;
    orm.uncoveredLines = domain.uncoveredLines;
    orm.totalLines = domain.totalLines;
    orm.coveredLines = domain.coveredLines;
  }
}
