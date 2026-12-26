import { IsArray, IsBoolean, IsEnum, IsNumber, IsOptional, IsString, MaxLength, ValidateIf } from 'class-validator';
import { HabitType } from '@prisma/client';

export class CreateHabitDto {
  @IsString()
  name!: string;

  @IsEnum(HabitType)
  type!: HabitType;

  @IsOptional()
  @ValidateIf((_object, value) => value !== null)
  @IsNumber()
  targetValue?: number | null;

  @IsOptional()
  @ValidateIf((_object, value) => value !== null)
  @IsString()
  unit?: string | null;

  @IsOptional()
  @IsArray()
  scheduleDays?: number[];

  @IsOptional()
  @ValidateIf((_object, value) => value !== null)
  @IsString()
  color?: string | null;

  // Dashboard widget id to mirror ('water'|'steps'|…); null/'' = not on dashboard.
  @IsOptional()
  @ValidateIf((_object, value) => value !== null)
  @IsString()
  @MaxLength(40)
  counterKey?: string | null;
}

export class UpdateHabitDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsEnum(HabitType) type?: HabitType;
  @IsOptional() @ValidateIf((_object, value) => value !== null) @IsNumber() targetValue?: number | null;
  @IsOptional() @ValidateIf((_object, value) => value !== null) @IsString() unit?: string | null;
  @IsOptional() @IsArray() scheduleDays?: number[];
  @IsOptional() @ValidateIf((_object, value) => value !== null) @IsString() color?: string | null;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @IsNumber() sortOrder?: number;
  @IsOptional()
  @ValidateIf((_object, value) => value !== null)
  @IsString()
  @MaxLength(40)
  counterKey?: string | null;
}

export class UpsertHabitLogDto {
  // Send null to clear a logged value; omit the field to leave it untouched.
  @IsOptional()
  @ValidateIf((_o, value) => value !== null)
  @IsNumber()
  valueNumeric?: number | null;

  @IsOptional()
  @IsBoolean()
  isDone?: boolean;

  @IsOptional()
  @IsString()
  note?: string;
}
