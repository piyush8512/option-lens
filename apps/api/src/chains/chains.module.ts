import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { ChainsController } from './chains.controller';
import { ChainsService } from './chains.service';
import { ChainSnapshot, ChainSnapshotSchema } from './chain.schema';

@Module({
  imports: [
    AuthModule,
    MongooseModule.forFeature([{ name: ChainSnapshot.name, schema: ChainSnapshotSchema }]),
  ],
  controllers: [ChainsController],
  providers: [ChainsService],
  exports: [ChainsService],
})
export class ChainsModule {}
