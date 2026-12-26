import { IsArray, IsEnum, IsISO8601, IsInt, IsNumber, IsOptional, IsString } from 'class-validator';
import { Horizon, MilestoneStatus } from '@prisma/client';

export class ListMilestonesDto {
  @IsOptional()
  @IsEnum(Horizon)
  horizon?: Horizon;

  @IsOptional()
  @IsISO8601()
  periodDate?: string;

  @IsOptional()
  @IsISO8601()
  from?: string;

  @IsOptional()
  @IsISO8601()
  to?: string;
}

export class CreateMilestoneDto {
  @IsString()
  title!: string;

  @IsOptional()
  @IsEnum(Horizon)
  horizon?: Horizon;

  @IsOptional()
  @IsISO8601()
  periodDate?: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  color?: string;

  @IsOptional()
  @IsNumber()
  targetValue?: number;

  @IsOptional()
  @IsNumber()
  progressValue?: number;

  @IsOptional()
  @IsString()
  unit?: string;

  @IsOptional()
  @IsEnum(MilestoneStatus)
  status?: MilestoneStatus;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateMilestoneDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsEnum(MilestoneStatus)
  status?: MilestoneStatus;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  color?: string;

  @IsOptional()
  @IsNumber()
  targetValue?: number;

  @IsOptional()
  @IsNumber()
  progressValue?: number;

  @IsOptional()
  @IsString()
  unit?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsISO8601()
  periodDate?: string;

  @IsOptional()
  @IsInt()
  sortOrder?: number;
}

export class ReorderMilestonesDto {
  @IsArray()
  @IsString({ each: true })
  ids!: string[];
}
