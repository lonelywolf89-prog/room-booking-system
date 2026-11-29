import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  Matches,
  Max,
  Min,
} from 'class-validator';

export class BookingFilterDto {
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  date?: string;

  @IsOptional() @Type(() => Number) @IsInt() @Min(8) @Max(11) floor?: number;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) roomId?: number;

  @IsOptional() @IsIn(['CONFIRMED', 'CANCELLED']) status?:
    'CONFIRMED' | 'CANCELLED';
}
