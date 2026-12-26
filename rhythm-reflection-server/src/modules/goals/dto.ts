import { IsArray, IsEnum, IsISO8601, IsInt, IsOptional, IsString } from 'class-validator';
import { GoalStatus, Horizon } from '@prisma/client';

export class ListGoalsDto {
  @IsOptional()
  @IsEnum(Horizon)
  horizon?: Horizon;

  @IsOptional()
  @IsISO8601()
  periodStart?: string;

  @IsOptional()
  @IsISO8601()
  from?: string;

  @IsOptional()
  @IsISO8601()
  to?: string;
}

export class CreateGoalDto {
  @IsString()
  title!: string;

  @IsOptional()
  @IsEnum(Horizon)
  horizon?: Horizon;

  @IsISO8601()
  periodStart!: string;

  @IsOptional()
  @IsISO8601()
  periodEnd?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsEnum(GoalStatus)
  status?: GoalStatus;
}

export class UpdateGoalDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsEnum(GoalStatus)
  status?: GoalStatus;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsISO8601()
  periodStart?: string;

  @IsOptional()
  @IsISO8601()
  periodEnd?: string;

  @IsOptional()
  @IsInt()
  sortOrder?: number;
}

export class ReorderGoalsDto {
  @IsArray()
  @IsString({ each: true })
  ids!: string[];
}
