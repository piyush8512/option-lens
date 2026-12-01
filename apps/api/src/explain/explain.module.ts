import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthModule } from '../auth/auth.module';
import { StrategiesModule } from '../strategies/strategies.module';
import { ExplainController } from './explain.controller';
import { EXPLAIN_SERVICE, explainProviderFactory } from './explain.service';

@Module({
  imports: [AuthModule, StrategiesModule],
  controllers: [ExplainController],
  providers: [{ provide: EXPLAIN_SERVICE, inject: [ConfigService], useFactory: explainProviderFactory }],
})
export class ExplainModule {}
