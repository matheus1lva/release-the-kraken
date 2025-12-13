import { Module } from '@nestjs/common';
import { ApplicationModule } from '../../application/application.module';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { GitHubModule } from '../../infrastructure/github/github.module';
import { CoverageController } from './controllers/coverage.controller';
import { JobsController } from './controllers/jobs.controller';
import { HealthController } from './controllers/health.controller';
import { DashboardController } from './controllers/dashboard.controller';

/**
 * API Module (Presentation Layer)
 * Exposes REST API endpoints
 */
@Module({
  imports: [ApplicationModule, DatabaseModule, GitHubModule],
  controllers: [
    CoverageController,
    JobsController,
    HealthController,
    DashboardController,
  ],
})
export class ApiModule {}
