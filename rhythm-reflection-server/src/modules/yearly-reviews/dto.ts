import { IsArray, IsOptional, IsString } from 'class-validator';

export class UpsertYearlyReviewDto {
  @IsOptional()
  @IsString()
  theme?: string;

  @IsOptional()
  @IsString()
  topGoal?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  quarters?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  wins?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  lessons?: string[];
}
