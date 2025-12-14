import { Module, OnModuleInit, Logger } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ApiModule } from './presentation/api/api.module';
import { RamdiskModule } from './infrastructure/ramdisk/ramdisk.module';
import { SandboxManager } from '@anthropic-ai/sandbox-runtime';
import {
    getSandboxConfig,
} from './infrastructure/ai/srt-config';

/**
 * Root Application Module
 * Wires together all modules and initializes security sandbox
 */
@Module({
  imports: [
    // Global configuration
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '.env.local'],
    }),

    // Ramdisk Module (must be before other modules so it initializes first)
    RamdiskModule,

    // API Module (REST endpoints)
    ApiModule,
  ],
})
export class AppModule implements OnModuleInit {
  private readonly logger = new Logger(AppModule.name);

  constructor(private readonly configService: ConfigService) {}

  /**
   * Initialize application on module load
   * - Initialize Anthropic Sandbox Runtime (ALWAYS ENABLED)
   */
  async onModuleInit() {
    this.logger.log(`🔒 Initializing Sandbox Runtime (ALWAYS ENABLED)...`);

    try {
      // Get sandbox configuration
      const sandboxConfig = getSandboxConfig();

      // Initialize SandboxManager
      await SandboxManager.initialize(sandboxConfig);

      this.logger.log(
        `✅ Sandbox Runtime initialized successfully with maximum security`,
      );
      this.logger.log(
        `   - Network: ${sandboxConfig.network.allowedDomains?.length || 0} allowed domains`,
      );
      this.logger.log(
        `   - Filesystem: ${sandboxConfig.filesystem.denyRead?.length || 0} denied read paths`,
      );
      this.logger.log(
        `   - Filesystem: ${sandboxConfig.filesystem.allowWrite?.length || 0} allowed write paths`,
      );
    } catch (error) {
      this.logger.error(
        `❌ Failed to initialize Sandbox Runtime: ${error}`,
      );
      this.logger.error(
        '   Enhanced sandboxing will be unavailable',
      );
      this.logger.error(
        '   Ensure dependencies are installed:',
      );
      this.logger.error('     - macOS: brew install ripgrep');
      this.logger.error(
        '     - Linux: apt-get install bubblewrap socat ripgrep',
      );
    }
  }
}
