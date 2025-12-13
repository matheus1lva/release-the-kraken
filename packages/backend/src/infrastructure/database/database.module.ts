import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { databaseConfig } from './database.config';
import { RepositoryOrmEntity } from './entities/repository.orm-entity';
import { CoverageFileOrmEntity } from './entities/coverage-file.orm-entity';
import { ImprovementJobOrmEntity } from './entities/improvement-job.orm-entity';
import { RepositoryRepository } from './repositories/repository.repository';
import { CoverageFileRepository } from './repositories/coverage-file.repository';
import { ImprovementJobRepository } from './repositories/improvement-job.repository';

/**
 * Database module
 * Provides TypeORM configuration and repository implementations
 */
@Module({
  imports: [
    TypeOrmModule.forRoot(databaseConfig),
    TypeOrmModule.forFeature([
      RepositoryOrmEntity,
      CoverageFileOrmEntity,
      ImprovementJobOrmEntity,
    ]),
  ],
  providers: [
    RepositoryRepository,
    CoverageFileRepository,
    ImprovementJobRepository,
  ],
  exports: [
    RepositoryRepository,
    CoverageFileRepository,
    ImprovementJobRepository,
  ],
})
export class DatabaseModule {}
