import { Module, Global } from '@nestjs/common';
import { RamdiskService } from './ramdisk.service';

/**
 * Ramdisk Module
 * 
 * Provides RAM disk service globally to all modules
 * 
 * The @Global() decorator makes RamdiskService available
 * to all modules without explicit imports
 */
@Global()
@Module({
  providers: [RamdiskService],
  exports: [RamdiskService],
})
export class RamdiskModule {}
