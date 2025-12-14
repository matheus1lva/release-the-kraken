import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ClaudeCLIProvider } from './claude-cli.provider';
import { SandboxService } from './sandbox.service';
import { EnhancedSandboxService } from './enhanced-sandbox.service';
import { WorkspaceService } from './workspace.service';
import { RamdiskModule } from '../ramdisk/ramdisk.module';

/**
 * AI Module (Infrastructure Layer)
 * Provides AI-powered test generation via Claude CLI
 *
 * Security Features:
 * - Enhanced OS-level sandboxing (Anthropic Sandbox Runtime)
 * - Maximum deny list for filesystem reads
 * - Network filtering (allow-only pattern)
 * - Unix socket blocking
 *
 * Exports:
 * - ClaudeCLIProvider: Implementation of IAIProvider interface
 * - EnhancedSandboxService: Enhanced CLI execution with OS-level sandboxing
 *
 * Dependencies:
 * - ConfigModule: For ANTHROPIC_API_KEY and sandbox settings
 * - RamdiskModule: For high-performance temp storage
 * - SandboxService: Base sandbox service
 * - WorkspaceService: For temporary workspace management
 */
@Module({
  imports: [ConfigModule, RamdiskModule],
  providers: [
    ClaudeCLIProvider,
    SandboxService,
    EnhancedSandboxService,
    WorkspaceService,
  ],
  exports: [ClaudeCLIProvider, EnhancedSandboxService],
})
export class AIModule {}
