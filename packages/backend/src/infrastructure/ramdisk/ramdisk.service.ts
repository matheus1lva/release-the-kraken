import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createRamDisk, deleteRamDisk } from 'ramdsk';
import * as os from 'os';

/**
 * Ramdisk Service (Infrastructure Layer)
 *
 * Manages RAM disk for high-performance temporary storage
 *
 * Benefits:
 * - 10-50x faster I/O compared to SSD
 * - Enhanced security (data never persists to disk)
 * - Reduced disk wear
 * - Automatic cleanup on shutdown
 *
 * Lifecycle:
 * - Creates RAM disk on app startup
 * - Provides temp directory path to other services
 * - Deletes RAM disk on app shutdown
 * - Graceful fallback to os.tmpdir() if creation fails
 *
 * Platform Support:
 * - macOS: Full support (hdiutil)
 * - Linux: Full support (tmpfs)
 * - Windows: Not supported (auto-disables, uses os.tmpdir())
 */
@Injectable()
export class RamdiskService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RamdiskService.name);
  private ramdiskPath: string | null = null;
  private enabled: boolean;
  private sizeMB: number;
  private name: string;

  constructor(private readonly configService: ConfigService) {
    // Read configuration from environment variables
    this.enabled =
      this.configService.get<string>('RAMDISK_ENABLED') !== 'false';
    this.sizeMB = parseInt(
      this.configService.get<string>('RAMDISK_SIZE_MB') || '4096',
      10,
    );
    this.name = this.configService.get<string>('RAMDISK_NAME') || 'kraken-temp';

    // Disable on Windows (ramdsk package doesn't support Windows)
    if (process.platform === 'win32') {
      this.enabled = false;
      this.logger.warn(
        'Ramdisk not supported on Windows, using regular temp directory',
      );
    }
  }

  /**
   * Initialize ramdisk on module startup
   * Creates RAM disk with configured size
   */
  async onModuleInit() {
    if (!this.enabled) {
      this.logger.log('Ramdisk disabled, using regular temp directory');
      return;
    }

    try {
      this.logger.log(`Creating RAM disk: ${this.name} (${this.sizeMB}MB)...`);

      // ramdsk expects size in BYTES (not KB as documented!)
      // macOS: size / 512 = sectors for hdiutil
      // Linux: size = bytes for tmpfs
      const sizeBytes = this.sizeMB * 1024 * 1024;

      // Create RAM disk (returns mount path like /Volumes/kraken-temp on macOS)
      this.ramdiskPath = await createRamDisk(this.name, sizeBytes);

      this.logger.log(
        `✅ RAM disk created successfully: ${this.ramdiskPath} (${this.sizeMB}MB)`,
      );
      this.logger.log(`   Platform: ${process.platform}`);
      this.logger.log(
        `   All temp files will be stored in RAM for maximum performance`,
      );
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      this.logger.error(`❌ Failed to create RAM disk: ${errorMessage}`);
      this.logger.warn('⚠️  Falling back to regular temp directory');
      this.enabled = false;
    }
  }

  /**
   * Cleanup ramdisk on module destruction (app shutdown)
   * Deletes RAM disk and all its contents
   */
  async onModuleDestroy() {
    if (this.ramdiskPath) {
      try {
        this.logger.log(`Deleting RAM disk: ${this.ramdiskPath}...`);
        await deleteRamDisk(this.ramdiskPath);
        this.logger.log(
          `✅ RAM disk deleted successfully: ${this.ramdiskPath}`,
        );
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        this.logger.error(`Failed to delete RAM disk: ${errorMessage}`);
        this.logger.warn('RAM disk may need manual cleanup');
      }
    }
  }

  /**
   * Get temp directory path
   * Returns ramdisk path if available, otherwise falls back to os.tmpdir()
   *
   * @returns Absolute path to temp directory
   */
  getTempDir(): string {
    return this.ramdiskPath || os.tmpdir();
  }

  /**
   * Check if ramdisk is enabled and active
   *
   * @returns true if ramdisk is successfully created and active
   */
  isEnabled(): boolean {
    return this.enabled && this.ramdiskPath !== null;
  }

  /**
   * Get ramdisk statistics (for monitoring)
   *
   * @returns Ramdisk info or null if disabled
   */
  getInfo(): { path: string; sizeMB: number; name: string } | null {
    if (!this.ramdiskPath) {
      return null;
    }

    return {
      path: this.ramdiskPath,
      sizeMB: this.sizeMB,
      name: this.name,
    };
  }
}
