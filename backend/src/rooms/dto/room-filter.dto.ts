import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class RoomFilterDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(8) @Max(11) floor?: number;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) minCapacity?: number;

  @IsOptional() @IsString() @IsNotEmpty() facility?: string;
}
