import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ClaudeCLIProvider } from './claude-cli.provider';
import { SandboxService } from './sandbox.service';
import { WorkspaceService } from './workspace.service';

/**
 * AI Module (Infrastructure Layer)
 * Provides AI-powered test generation via Claude CLI
 *
 * Exports:
 * - ClaudeCLIProvider: Implementation of IAIProvider interface
 *
 * Dependencies:
 * - ConfigModule: For ANTHROPIC_API_KEY
 * - SandboxService: For secure CLI execution
 * - WorkspaceService: For temporary workspace management
 */
@Module({
  imports: [ConfigModule],
  providers: [ClaudeCLIProvider, SandboxService, WorkspaceService],
  exports: [ClaudeCLIProvider],
})
export class AIModule {}
