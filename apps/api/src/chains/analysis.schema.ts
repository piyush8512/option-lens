import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type AnalysisSnapshotDocument = HydratedDocument<AnalysisSnapshot>;

@Schema({ timestamps: true })
export class AnalysisSnapshot {
  @Prop({ required: true }) userId!: string;
  @Prop({ required: true }) chainId!: string;
  @Prop({ type: Object, required: true }) input!: Record<string, unknown>;
  @Prop({ type: Object, required: true }) result!: Record<string, unknown>;
}

export const AnalysisSnapshotSchema = SchemaFactory.createForClass(AnalysisSnapshot);
