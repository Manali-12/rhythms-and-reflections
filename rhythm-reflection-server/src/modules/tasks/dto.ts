import { IsArray, IsBoolean, IsEnum, IsISO8601, IsInt, IsOptional, IsString } from 'class-validator';
import { Horizon, TaskStatus } from '@prisma/client';

export class CreateTaskDto {
  @IsString()
  title!: string;

  @IsOptional()
  @IsEnum(Horizon)
  horizon?: Horizon;

  @IsISO8601()
  periodStart!: string;

  @IsOptional()
  @IsISO8601()
  dueDate?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsEnum(TaskStatus)
  status?: TaskStatus;
}

export class UpdateTaskDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsEnum(TaskStatus)
  status?: TaskStatus;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsISO8601()
  periodStart?: string;

  @IsOptional()
  @IsISO8601()
  dueDate?: string;

  @IsOptional()
  @IsInt()
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  isPriority?: boolean;
}

export class ReorderTasksDto {
  @IsArray()
  @IsString({ each: true })
  ids!: string[];
}

export class CarryOverTasksDto {
  @IsArray()
  @IsString({ each: true })
  ids!: string[];

  @IsISO8601()
  targetDate!: string;
}

export class SetDayPriorityDto {
  @IsISO8601()
  date!: string;

  @IsString()
  title!: string;
}
