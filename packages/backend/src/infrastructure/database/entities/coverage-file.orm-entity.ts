import {
  Entity,
  Column,
  PrimaryColumn,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { RepositoryOrmEntity } from './repository.orm-entity';

/**
 * TypeORM Entity for CoverageFile
 * Maps domain CoverageFile entity to database table
 */
@Entity('coverage_files')
export class CoverageFileOrmEntity {
  @PrimaryColumn('varchar')
  id: string;

  @Column('varchar')
  filePath: string;

  @Column('decimal', { precision: 5, scale: 2 })
  coveragePercentage: number;

  @Column('simple-json')
  uncoveredLines: number[];

  @Column('varchar')
  repositoryId: string;

  @Column('int', { default: 0 })
  totalLines: number;

  @Column('int', { default: 0 })
  coveredLines: number;

  @CreateDateColumn()
  createdAt: Date;

  @ManyToOne(() => RepositoryOrmEntity, (repository) => repository.files)
  @JoinColumn({ name: 'repositoryId' })
  repository: RepositoryOrmEntity;
}
