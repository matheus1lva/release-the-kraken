import {
  Entity,
  Column,
  PrimaryColumn,
  CreateDateColumn,
  OneToMany,
} from 'typeorm';
import { CoverageFileOrmEntity } from './coverage-file.orm-entity';
import { ImprovementJobOrmEntity } from './improvement-job.orm-entity';

/**
 * TypeORM Entity for Repository
 * Maps domain Repository entity to database table
 */
@Entity('repositories')
export class RepositoryOrmEntity {
  @PrimaryColumn('varchar')
  id: string;

  @Column('varchar')
  url: string;

  @Column('varchar')
  owner: string;

  @Column('varchar')
  name: string;

  @Column('varchar', { default: 'main' })
  defaultBranch: string;

  @CreateDateColumn()
  createdAt: Date;

  @OneToMany(() => CoverageFileOrmEntity, (file) => file.repository)
  files: CoverageFileOrmEntity[];

  @OneToMany(() => ImprovementJobOrmEntity, (job) => job.repository)
  jobs: ImprovementJobOrmEntity[];
}
