import { IsDefined, IsString } from 'class-validator';

export class UpsertSettingDto {
  /** Any JSON value: string, object, array, number or boolean. */
  @IsDefined()
  value?: unknown;
}

export class GetSettingDto {
  @IsString()
  key!: string;
}
