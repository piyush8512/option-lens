import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from './auth/auth.module';
import { ChainsModule } from './chains/chains.module';
import { DatabaseModule } from './database/database.module';
import { ExplainModule } from './explain/explain.module';
import { HealthController } from './health.controller';
import { StrategiesModule } from './strategies/strategies.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.get<string>('MONGO_URL', 'mongodb://localhost:27017/optionlens'),
      }),
    }),
    DatabaseModule,
    AuthModule,
    ChainsModule,
    StrategiesModule,
    ExplainModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
