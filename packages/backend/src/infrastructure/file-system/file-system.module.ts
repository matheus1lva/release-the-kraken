import { Module } from '@nestjs/common';
import { FileDiscoveryService } from './file-discovery.service';

/**
 * File System Module
 * Provides services for working with cloned repositories
 */
@Module({
  providers: [FileDiscoveryService],
  exports: [FileDiscoveryService],
})
export class FileSystemModule {}
