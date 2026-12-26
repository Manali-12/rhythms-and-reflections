import { IsArray, IsISO8601, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpsertDailyEntryDto {
  @IsOptional()
  @IsString()
  memory?: string;

  @IsOptional()
  @IsString()
  learned?: string;

  @IsOptional()
  @IsString()
  mood?: string;

  @IsOptional()
  @IsString()
  moodNote?: string;

  @IsOptional()
  @IsArray()
  highlights?: string[];

  @IsOptional()
  @IsObject()
  counters?: Record<string, number>;

  /** 📸 Photo of the day — a compressed `data:image/jpeg;base64,…` URL (~1600px JPEG ≈ 150–300KB base64). */
  @IsOptional()
  @IsString()
  @MaxLength(600_000)
  photo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  photoCaption?: string;

  @IsOptional()
  @IsString()
  @MaxLength(24)
  photoEmoji?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  photoFeeling?: string;
}

/** Widget counter merge: `{ counters: { water: 3 } }` sets only those keys. */
export class MergeCountersDto {
  @IsObject()
  counters!: Record<string, number>;
}

export class DailyEntryQueryDto {
  @IsISO8601()
  from!: string;

  @IsISO8601()
  to!: string;
}
