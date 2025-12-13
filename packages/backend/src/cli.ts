import { CommandFactory } from 'nest-commander';
import { LogLevel } from '@nestjs/common';
import { CliModule } from './presentation/cli/cli.module';

/**
 * Configures log level based on LOG_LEVEL environment variable
 * Supported values: error, warn, log, debug, verbose
 * Default: log
 */
function getLogLevels(): LogLevel[] {
  const logLevel = (process.env.LOG_LEVEL || 'log').toLowerCase();

  const levels: Record<string, LogLevel[]> = {
    error: ['error'],
    warn: ['error', 'warn'],
    log: ['error', 'warn', 'log'],
    debug: ['error', 'warn', 'log', 'debug'],
    verbose: ['error', 'warn', 'log', 'debug', 'verbose'],
  };

  return levels[logLevel] || levels.log;
}

/**
 * CLI Entry Point
 * Usage: pnpm cli <command> [args]
 */
async function bootstrap() {
  try {
    await CommandFactory.run(CliModule, {
      logger: getLogLevels(),
      errorHandler: (err) => {
        console.error('CLI Error:', err.message);
        console.error('Stack:', err.stack);
        process.exit(1);
      },
    });
  } catch (error) {
    console.error('Bootstrap Error:', error);
    process.exit(1);
  }
}

void bootstrap();
