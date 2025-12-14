import { Module } from '@nestjs/common';
import { GitHubService } from './github.service';
import { RamdiskModule } from '../ramdisk/ramdisk.module';

/**
 * GitHub Module
 * Provides GitHub integration services
 */
@Module({
  imports: [RamdiskModule],
  providers: [GitHubService],
  exports: [GitHubService],
})
export class GitHubModule {}
