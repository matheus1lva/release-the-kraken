import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CoverageFile } from '../../../domain/entities/coverage-file.entity';
import { CoverageFileOrmEntity } from '../entities/coverage-file.orm-entity';
import { CoverageFileMapper } from '../mappers/coverage-file.mapper';

/**
 * Repository implementation for CoverageFile domain entity
 * Handles persistence using TypeORM
 */
@Injectable()
export class CoverageFileRepository {
  constructor(
    @InjectRepository(CoverageFileOrmEntity)
    private readonly ormRepository: Repository<CoverageFileOrmEntity>,
  ) {}

  /**
   * Saves a coverage file to the database
   */
  async save(file: CoverageFile): Promise<void> {
    const ormEntity = CoverageFileMapper.toOrm(file);
    await this.ormRepository.save(ormEntity);
  }

  /**
   * Saves multiple coverage files
   */
  async saveAll(files: CoverageFile[]): Promise<void> {
    const ormEntities = files.map((file) => CoverageFileMapper.toOrm(file));
    await this.ormRepository.save(ormEntities);
  }

  /**
   * Finds a coverage file by ID
   */
  async findById(id: string): Promise<CoverageFile | null> {
    const ormEntity = await this.ormRepository.findOne({ where: { id } });
    return ormEntity ? CoverageFileMapper.toDomain(ormEntity) : null;
  }

  /**
   * Finds all coverage files for a repository
   */
  async findByRepositoryId(repositoryId: string): Promise<CoverageFile[]> {
    const ormEntities = await this.ormRepository.find({
      where: { repositoryId },
      order: { filePath: 'ASC' },
    });
    return ormEntities.map((orm) => CoverageFileMapper.toDomain(orm));
  }

  /**
   * Finds files with coverage below threshold
   */
  async findLowCoverageFiles(
    repositoryId: string,
    threshold: number = 80,
  ): Promise<CoverageFile[]> {
    const ormEntities = await this.ormRepository
      .createQueryBuilder('file')
      .where('file.repositoryId = :repositoryId', { repositoryId })
      .andWhere('file.coveragePercentage < :threshold', { threshold })
      .orderBy('file.coveragePercentage', 'ASC')
      .getMany();

    return ormEntities.map((orm) => CoverageFileMapper.toDomain(orm));
  }

  /**
   * Deletes all coverage files for a repository
   */
  async deleteByRepositoryId(repositoryId: string): Promise<void> {
    await this.ormRepository.delete({ repositoryId });
  }

  /**
   * Checks if a file exists
   */
  async exists(id: string): Promise<boolean> {
    const count = await this.ormRepository.count({ where: { id } });
    return count > 0;
  }

  /**
   * Finds a coverage file by repository ID and file path
   */
  async findByPath(
    repositoryId: string,
    filePath: string,
  ): Promise<CoverageFile | null> {
    const ormEntity = await this.ormRepository.findOne({
      where: { repositoryId, filePath },
    });
    return ormEntity ? CoverageFileMapper.toDomain(ormEntity) : null;
  }
}
