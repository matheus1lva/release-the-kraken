import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger, LogLevel } from '@nestjs/common';
import { AppModule } from './app.module';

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
 * Validates required environment variables on startup
 */
function validateEnvironment() {
  const logger = new Logger('Bootstrap');
  const requiredVars = ['ANTHROPIC_API_KEY', 'GITHUB_TOKEN'];
  const missing: string[] = [];

  requiredVars.forEach((varName) => {
    if (!process.env[varName]) {
      missing.push(varName);
    }
  });

  if (missing.length > 0) {
    logger.error('❌ Missing required environment variables:');
    missing.forEach((varName) => {
      logger.error(`   - ${varName}`);
    });
    logger.error('\n📝 Please set these in your .env file');
    logger.error('💡 See .env.example for reference\n');
    process.exit(1);
  }

  const logLevel = process.env.LOG_LEVEL || 'log';
  logger.log('✅ All required environment variables are set');
  logger.log(`🔍 Log level: ${logLevel.toUpperCase()}`);
}

async function bootstrap() {
  // Validate environment variables before starting
  validateEnvironment();

  const app = await NestFactory.create(AppModule, {
    logger: getLogLevels(),
  });

  // Enable CORS for frontend
  app.enableCors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true,
  });

  // Enable global validation
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const port = process.env.PORT || 3000;
  await app.listen(port);

  console.log(`\n🚀 Server running on http://localhost:${port}`);
  console.log(`📊 API available at http://localhost:${port}/api`);
  console.log(`💚 Health check at http://localhost:${port}/api/health\n`);
}

// not needed for this situation
// eslint-disable-next-line @typescript-eslint/no-floating-promises
bootstrap();
