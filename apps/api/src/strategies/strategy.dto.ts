import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsIn,
  IsInt,
  IsMongoId,
  IsNumber,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class LegSelectionDto {
  @IsIn(['BUY', 'SELL'])
  side!: 'BUY' | 'SELL';

  @IsIn(['CE', 'PE'])
  type!: 'CE' | 'PE';

  @Type(() => Number)
  @IsNumber()
  @Min(0.01)
  strike!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  lots!: number;
}

export class AnalyzeStrategyDto {
  @IsMongoId()
  chainId!: string;

  @ArrayMinSize(1)
  @ArrayMaxSize(4)
  @ValidateNested({ each: true })
  @Type(() => LegSelectionDto)
  legs!: LegSelectionDto[];
}

export class SaveStrategyDto extends AnalyzeStrategyDto {
  @IsString()
  name!: string;
}
