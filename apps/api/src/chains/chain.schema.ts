import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ChainSnapshotDocument = HydratedDocument<ChainSnapshot>;

@Schema({ timestamps: true })
export class ChainSnapshot {
  @Prop({ required: true }) userId!: string;
  @Prop({ required: true }) symbol!: string;
  @Prop({ required: true }) expiry!: string;
  @Prop({ required: true }) spot!: number;
  @Prop({ required: true }) lotSize!: number;
  @Prop({ required: true }) snapshotTime!: string;
  createdAt!: Date;
  updatedAt!: Date;
  @Prop({ type: [Object], required: true }) rows!: Array<{
    symbol: string;
    expiry: string;
    strike: number;
    type: 'CE' | 'PE';
    ltp: number;
    bid: number;
    ask: number;
    oi: number;
  }>;
}

export const ChainSnapshotSchema = SchemaFactory.createForClass(ChainSnapshot);
