import { IsEnum, IsISO8601, IsOptional, IsString, Matches } from 'class-validator';
import { TimeBlockCategory, TimeBlockKind } from '@prisma/client';

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export class CreateTimeBlockDto {
  @IsISO8601()
  date!: string;

  @IsEnum(TimeBlockKind)
  kind!: TimeBlockKind;

  @Matches(TIME_PATTERN, { message: 'startTime must be in HH:mm format' })
  startTime!: string;

  @IsOptional()
  @Matches(TIME_PATTERN, { message: 'endTime must be in HH:mm format' })
  endTime?: string;

  @IsString()
  title!: string;

  @IsOptional()
  @IsEnum(TimeBlockCategory)
  category?: TimeBlockCategory;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateTimeBlockDto {
  @IsOptional()
  @IsISO8601()
  date?: string;

  @IsOptional()
  @IsEnum(TimeBlockKind)
  kind?: TimeBlockKind;

  @IsOptional()
  @Matches(TIME_PATTERN, { message: 'startTime must be in HH:mm format' })
  startTime?: string;

  @IsOptional()
  @Matches(TIME_PATTERN, { message: 'endTime must be in HH:mm format' })
  endTime?: string | null;

  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsEnum(TimeBlockCategory)
  category?: TimeBlockCategory;

  @IsOptional()
  @IsString()
  notes?: string;
}
