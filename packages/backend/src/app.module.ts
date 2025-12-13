import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ApiModule } from './presentation/api/api.module';

/**
 * Root Application Module
 * Wires together all modules
 */
@Module({
  imports: [
    // Global configuration
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '.env.local'],
    }),

    // API Module (REST endpoints)
    ApiModule,
  ],
})
export class AppModule {}
