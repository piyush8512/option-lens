import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { ChainsModule } from '../chains/chains.module';
import { AnalysisSnapshot, AnalysisSnapshotSchema } from '../chains/analysis.schema';
import { StrategiesController } from './strategies.controller';
import { StrategiesService } from './strategies.service';

@Module({
  imports: [
    AuthModule,
    ChainsModule,
    MongooseModule.forFeature([{ name: AnalysisSnapshot.name, schema: AnalysisSnapshotSchema }]),
  ],
  controllers: [StrategiesController],
  providers: [StrategiesService],
  exports: [StrategiesService],
})
export class StrategiesModule {}
