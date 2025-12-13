import { Module } from '@nestjs/common';
import { GitHubService } from './github.service';

/**
 * GitHub Module
 * Provides GitHub integration services
 */
@Module({
  providers: [GitHubService],
  exports: [GitHubService],
})
export class GitHubModule {}
