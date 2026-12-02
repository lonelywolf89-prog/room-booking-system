import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class AvailabilityFilterDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(8) @Max(11)
  floor?: number;
}
