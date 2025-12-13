import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { RepositoryOrmEntity } from './entities/repository.orm-entity';
import { CoverageFileOrmEntity } from './entities/coverage-file.orm-entity';
import { ImprovementJobOrmEntity } from './entities/improvement-job.orm-entity';

/**
 * TypeORM configuration for SQLite
 * Using better-sqlite3 for better performance and reliability
 */
export const databaseConfig: TypeOrmModuleOptions = {
  type: 'better-sqlite3',
  database: process.env.DATABASE_PATH || './database.sqlite',
  entities: [
    RepositoryOrmEntity,
    CoverageFileOrmEntity,
    ImprovementJobOrmEntity,
  ],
  synchronize: true, // Auto-create tables (development only)
  logging: process.env.NODE_ENV === 'development',
};
