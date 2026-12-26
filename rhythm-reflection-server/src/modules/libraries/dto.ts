import { IsEnum, IsNumber, IsOptional, IsString, MaxLength, ValidateIf } from 'class-validator';
import { LibraryKind } from '@prisma/client';

export class CreateLibraryDto {
  @IsString()
  @MaxLength(80)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(8)
  emoji?: string;

  @IsOptional()
  @IsEnum(LibraryKind)
  kind?: LibraryKind;
}

export class UpdateLibraryDto {
  @IsOptional() @IsString() @MaxLength(80) name?: string;
  @IsOptional() @IsString() @MaxLength(8) emoji?: string;
  @IsOptional() @IsEnum(LibraryKind) kind?: LibraryKind;
  @IsOptional() @IsNumber() sortOrder?: number;
}

export class CreateLibraryEntryDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20_000)
  text?: string;

  // compressed JPEG data-URL (same route as photo-of-the-day) — rides the backup
  @IsOptional()
  @IsString()
  @MaxLength(600_000)
  photo?: string;
}

export class UpdateLibraryEntryDto {
  @IsOptional() @IsString() @MaxLength(200) title?: string;
  @IsOptional() @IsString() @MaxLength(20_000) text?: string;
  // send null to remove the photo
  @IsOptional()
  @ValidateIf((_object, value) => value !== null)
  @IsString()
  @MaxLength(600_000)
  photo?: string | null;
}
