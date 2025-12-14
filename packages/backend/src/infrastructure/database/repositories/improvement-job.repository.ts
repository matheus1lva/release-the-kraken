import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ImprovementJob } from '../../../domain/entities/improvement-job.entity';
import { ImprovementJobOrmEntity } from '../entities/improvement-job.orm-entity';
import { ImprovementJobMapper } from '../mappers/improvement-job.mapper';
import { JobStatus } from '../../../domain/enums/job-status.enum';

/**
 * Repository implementation for ImprovementJob domain entity
 * Handles persistence using TypeORM
 */
@Injectable()
export class ImprovementJobRepository {
  constructor(
    @InjectRepository(ImprovementJobOrmEntity)
    private readonly ormRepository: Repository<ImprovementJobOrmEntity>,
  ) {}

  /**
   * Saves an improvement job to the database
   */
  async save(job: ImprovementJob): Promise<void> {
    const existing = await this.ormRepository.findOne({
      where: { id: job.id },
    });

    if (existing) {
      // Update existing
      ImprovementJobMapper.updateOrm(job, existing);
      await this.ormRepository.save(existing);
    } else {
      // Create new
      const ormEntity = ImprovementJobMapper.toOrm(job);
      await this.ormRepository.save(ormEntity);
    }
  }

  /**
   * Finds an improvement job by ID
   */
  async findById(id: string): Promise<ImprovementJob | null> {
    const ormEntity = await this.ormRepository.findOne({ where: { id } });
    return ormEntity ? ImprovementJobMapper.toDomain(ormEntity) : null;
  }

  /**
   * Finds all jobs for a repository
   */
  async findByRepositoryId(repositoryId: string): Promise<ImprovementJob[]> {
    const ormEntities = await this.ormRepository.find({
      where: { repositoryId },
      order: { createdAt: 'DESC' },
    });
    return ormEntities.map((orm) => ImprovementJobMapper.toDomain(orm));
  }

  /**
   * Finds the latest job for a repository
   */
  async findLatestByRepositoryId(
    repositoryId: string,
  ): Promise<ImprovementJob | null> {
    const ormEntity = await this.ormRepository.findOne({
      where: { repositoryId },
      order: { createdAt: 'DESC' },
    });
    return ormEntity ? ImprovementJobMapper.toDomain(ormEntity) : null;
  }

  /**
   * Finds all jobs with a specific status
   */
  async findByStatus(status: JobStatus): Promise<ImprovementJob[]> {
    const ormEntities = await this.ormRepository.find({
      where: { status },
      order: { createdAt: 'ASC' },
    });
    return ormEntities.map((orm) => ImprovementJobMapper.toDomain(orm));
  }

  /**
   * Finds all pending jobs
   */
  async findPending(): Promise<ImprovementJob[]> {
    return this.findByStatus(JobStatus.PENDING);
  }

  /**
   * Finds all running jobs
   */
  async findRunning(): Promise<ImprovementJob[]> {
    return this.findByStatus(JobStatus.RUNNING);
  }

  /**
   * Finds all pending jobs for a repository (for queue serialization)
   */
  async findPendingByRepositoryId(
    repositoryId: string,
  ): Promise<ImprovementJob[]> {
    const ormEntities = await this.ormRepository.find({
      where: { repositoryId, status: JobStatus.PENDING },
      order: { createdAt: 'ASC' },
    });
    return ormEntities.map((orm) => ImprovementJobMapper.toDomain(orm));
  }

  /**
   * Finds all jobs
   */
  async findAll(): Promise<ImprovementJob[]> {
    const ormEntities = await this.ormRepository.find({
      order: { createdAt: 'DESC' },
    });
    return ormEntities.map((orm) => ImprovementJobMapper.toDomain(orm));
  }

  /**
   * Deletes a job by ID
   */
  async delete(id: string): Promise<void> {
    await this.ormRepository.delete(id);
  }

  /**
   * Checks if a job exists
   */
  async exists(id: string): Promise<boolean> {
    const count = await this.ormRepository.count({ where: { id } });
    return count > 0;
  }
}
