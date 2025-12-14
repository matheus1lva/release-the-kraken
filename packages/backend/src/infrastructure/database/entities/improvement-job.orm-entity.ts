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
 * 
 * Supports multiple files per job - fileIds stored as JSON array
 */
@Entity('improvement_jobs')
export class ImprovementJobOrmEntity {
  @PrimaryColumn('varchar')
  id: string;

  @Column('varchar')
  status: JobStatus;

  @Column('varchar')
  repositoryId: string;

  /**
   * JSON array of file IDs to process
   * Stored as JSON string in SQLite
   */
  @Column('text')
  fileIds: string;

  @Column('varchar', { nullable: true })
  prUrl?: string;

  @Column('text', { nullable: true })
  error?: string;

  @Column('int', { default: 0 })
  progress: number;

  @Column('int', { default: 0 })
  processedFiles: number;

  @Column('int', { default: 0 })
  totalFiles: number;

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
