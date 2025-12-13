import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository as TypeOrmRepository } from 'typeorm';
import { Repository } from '../../../domain/entities/repository.entity';
import { RepositoryOrmEntity } from '../entities/repository.orm-entity';
import { RepositoryMapper } from '../mappers/repository.mapper';

/**
 * Repository implementation for Repository domain entity
 * Handles persistence using TypeORM
 */
@Injectable()
export class RepositoryRepository {
  constructor(
    @InjectRepository(RepositoryOrmEntity)
    private readonly ormRepository: TypeOrmRepository<RepositoryOrmEntity>,
  ) {}

  /**
   * Saves a repository to the database
   */
  async save(repository: Repository): Promise<void> {
    const ormEntity = RepositoryMapper.toOrm(repository);
    await this.ormRepository.save(ormEntity);
  }

  /**
   * Finds a repository by ID
   */
  async findById(id: string): Promise<Repository | null> {
    const ormEntity = await this.ormRepository.findOne({ where: { id } });
    return ormEntity ? RepositoryMapper.toDomain(ormEntity) : null;
  }

  /**
   * Finds a repository by URL
   */
  async findByUrl(url: string): Promise<Repository | null> {
    const ormEntity = await this.ormRepository.findOne({ where: { url } });
    return ormEntity ? RepositoryMapper.toDomain(ormEntity) : null;
  }

  /**
   * Finds all repositories
   */
  async findAll(): Promise<Repository[]> {
    const ormEntities = await this.ormRepository.find();
    return ormEntities.map((orm) => RepositoryMapper.toDomain(orm));
  }

  /**
   * Deletes a repository by ID
   */
  async delete(id: string): Promise<void> {
    await this.ormRepository.delete(id);
  }

  /**
   * Checks if a repository exists
   */
  async exists(id: string): Promise<boolean> {
    const count = await this.ormRepository.count({ where: { id } });
    return count > 0;
  }
}
