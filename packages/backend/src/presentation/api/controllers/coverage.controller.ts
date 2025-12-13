import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  HttpCode,
  HttpStatus,
  ValidationPipe,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AnalyzeRepositoryUseCase } from '../../../application/use-cases/analyze-repository.use-case';
import { ListLowCoverageFilesUseCase } from '../../../application/use-cases/list-files.use-case';
import {
  AnalyzeRepositoryDto,
  AnalyzeRepositoryResponseDto,
  CoverageFileSummaryDto,
} from '../../../application/dto/analyze-repository.dto';

/**
 * Coverage Controller
 * Handles HTTP requests for coverage analysis
 *
 * Note: Uses GITHUB_TOKEN from environment variables
 */
@Controller('api/coverage')
export class CoverageController {
  constructor(
    private readonly analyzeRepositoryUseCase: AnalyzeRepositoryUseCase,
    private readonly listFilesUseCase: ListLowCoverageFilesUseCase,
    private readonly configService: ConfigService,
  ) {}

  /**
   * POST /api/coverage/analyze
   * Analyzes a repository's test coverage
   *
   * Uses GITHUB_TOKEN from environment variables
   */
  @Post('analyze')
  @HttpCode(HttpStatus.OK)
  async analyzeRepository(
    @Body(ValidationPipe) dto: AnalyzeRepositoryDto,
  ): Promise<AnalyzeRepositoryResponseDto> {
    const githubToken = this.configService.get<string>('GITHUB_TOKEN');

    if (!githubToken) {
      throw new BadRequestException(
        'GITHUB_TOKEN environment variable is not set. Please configure it in .env file.',
      );
    }

    return this.analyzeRepositoryUseCase.execute({
      ...dto,
      githubToken,
    });
  }

  /**
   * GET /api/coverage/:repositoryId/files
   * Lists low coverage files for a repository
   */
  @Get(':repositoryId/files')
  async listLowCoverageFiles(
    @Param('repositoryId') repositoryId: string,
  ): Promise<CoverageFileSummaryDto[]> {
    return this.listFilesUseCase.execute(repositoryId, 80);
  }
}
