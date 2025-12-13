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
import { TriggerImprovementUseCase } from '../../../application/use-cases/trigger-improvement.use-case';
import { GetJobStatusUseCase } from '../../../application/use-cases/get-job-status.use-case';
import { ListJobsUseCase } from '../../../application/use-cases/list-jobs.use-case';
import {
  TriggerImprovementDto,
  TriggerImprovementResponseDto,
} from '../../../application/dto/trigger-improvement.dto';
import {
  JobStatusResponseDto,
  ListJobsResponseDto,
} from '../../../application/dto/job-status.dto';

/**
 * Jobs Controller
 * Handles HTTP requests for improvement jobs
 *
 * Note: Uses GITHUB_TOKEN from environment variables
 */
@Controller('api/jobs')
export class JobsController {
  constructor(
    private readonly triggerImprovementUseCase: TriggerImprovementUseCase,
    private readonly getJobStatusUseCase: GetJobStatusUseCase,
    private readonly listJobsUseCase: ListJobsUseCase,
    private readonly configService: ConfigService,
  ) {}

  /**
   * POST /api/jobs/improve
   * Triggers coverage improvement for a file
   *
   * Uses GITHUB_TOKEN from environment variables
   */
  @Post('improve')
  @HttpCode(HttpStatus.CREATED)
  async triggerImprovement(
    @Body(ValidationPipe) dto: TriggerImprovementDto,
  ): Promise<TriggerImprovementResponseDto> {
    const githubToken = this.configService.get<string>('GITHUB_TOKEN');

    if (!githubToken) {
      throw new BadRequestException(
        'GITHUB_TOKEN environment variable is not set. Please configure it in .env file.',
      );
    }

    return this.triggerImprovementUseCase.execute({
      ...dto,
      githubToken,
    });
  }

  /**
   * GET /api/jobs/:jobId
   * Gets status of a specific job
   */
  @Get(':jobId')
  async getJobStatus(
    @Param('jobId') jobId: string,
  ): Promise<JobStatusResponseDto> {
    return this.getJobStatusUseCase.execute(jobId);
  }

  /**
   * GET /api/jobs
   * Lists all jobs
   */
  @Get()
  async listJobs(): Promise<ListJobsResponseDto> {
    return this.listJobsUseCase.execute();
  }
}
