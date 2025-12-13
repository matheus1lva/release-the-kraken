import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ApplicationModule } from '../../application/application.module';
import { AnalyzeCommand } from './commands/analyze.command';
import { ListCommand } from './commands/list.command';
import { ImproveCommand } from './commands/improve.command';
import { StatusCommand } from './commands/status.command';

/**
 * CLI Module
 * Provides command-line interface commands
 */
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '.env.local'],
      // Expand environment variables from .env file, but let .env override shell vars
      expandVariables: true,
      // Don't ignore .env file in favor of shell environment variables
      ignoreEnvFile: false,
    }),
    ApplicationModule,
  ],
  providers: [AnalyzeCommand, ListCommand, ImproveCommand, StatusCommand],
})
export class CliModule {}
