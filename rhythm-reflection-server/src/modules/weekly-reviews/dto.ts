import { IsISO8601, IsOptional, IsString } from 'class-validator';

export class ListWeeklyReviewsDto {
  @IsOptional()
  @IsISO8601()
  from?: string;

  @IsOptional()
  @IsISO8601()
  to?: string;
}

export class UpsertWeeklyReviewDto {
  @IsOptional()
  @IsString()
  focus?: string;

  @IsOptional()
  @IsString()
  wins?: string;

  @IsOptional()
  @IsString()
  lessons?: string;
}
