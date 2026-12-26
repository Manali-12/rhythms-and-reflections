import { IsArray, IsOptional, IsString } from 'class-validator';

export class UpsertMonthlyReviewDto {
  @IsOptional()
  @IsString()
  focus?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  wins?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  lessons?: string[];
}

/** Range filter for the list endpoint: `from`/`to` are `YYYY-MM` month strings. */
export class ListMonthlyReviewsDto {
  @IsOptional()
  @IsString()
  from?: string;

  @IsOptional()
  @IsString()
  to?: string;
}
