import {
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Min,
  IsDateString,
} from 'class-validator';

export class CreateBookingDto {
  @IsInt() @Min(1) roomId!: number;

  @IsString() @IsNotEmpty() @Matches(/\S/) bookedByName!: string;

  @IsEmail() bookedByEmail!: string;

  @IsOptional() @IsString() department?: string;

  @IsString() @IsNotEmpty() @Matches(/\S/) title!: string;

  @IsInt() @Min(1) attendeeCount!: number;

  @IsString()
  @IsDateString({ strict: true })
  @Matches(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/,
  )
  startTime!: string;

  @IsString()
  @IsDateString({ strict: true })
  @Matches(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/,
  )
  endTime!: string;

  @IsOptional() @IsString() notes?: string;
}
