import {
  Entity,
  Column,
  PrimaryColumn,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { RepositoryOrmEntity } from './repository.orm-entity';
import { JobStatus } from '../../../domain/enums/job-status.enum';

/**
 * TypeORM Entity for ImprovementJob
 * Maps domain ImprovementJob entity to database table
 */
@Entity('improvement_jobs')
export class ImprovementJobOrmEntity {
  @PrimaryColumn('varchar')
  id: string;

  @Column('varchar')
  status: JobStatus;

  @Column('varchar')
  fileId: string;

  @Column('varchar')
  repositoryId: string;

  @Column('varchar', { nullable: true })
  prUrl?: string;

  @Column('text', { nullable: true })
  error?: string;

  @Column('int', { default: 0 })
  progress: number;

  @CreateDateColumn()
  createdAt: Date;

  @Column('datetime', { nullable: true })
  startedAt?: Date;

  @Column('datetime', { nullable: true })
  completedAt?: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @ManyToOne(() => RepositoryOrmEntity, (repository) => repository.jobs)
  @JoinColumn({ name: 'repositoryId' })
  repository: RepositoryOrmEntity;
}
