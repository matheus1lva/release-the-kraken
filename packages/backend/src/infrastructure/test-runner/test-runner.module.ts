import { Module } from '@nestjs/common';
import { TestRunnerService } from './test-runner.service';
import { PackageManagerDetector } from './package-manager.detector';
import { TestCommandBuilder } from './test-command.builder';
import { ProcessRunner } from './process-runner';
import { AIModule } from '../ai/ai.module';

/**
 * Test Runner Module
 * Provides services for running tests with c8 coverage
 */
@Module({
  imports: [AIModule], // Import AIModule for EnhancedSandboxService
  providers: [
    TestRunnerService,
    PackageManagerDetector,
    TestCommandBuilder,
    ProcessRunner,
  ],
  exports: [TestRunnerService],
})
export class TestRunnerModule {}
