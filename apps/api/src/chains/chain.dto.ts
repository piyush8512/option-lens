import { IsDateString, IsNumber, IsString, Min } from 'class-validator';

export class ChainMetadataDto {
  @IsNumber()
  @Min(0.01)
  spot!: number;

  @IsNumber()
  @Min(1)
  lotSize!: number;

  @IsDateString()
  snapshotTime!: string;

  @IsString()
  symbol!: string;
}
