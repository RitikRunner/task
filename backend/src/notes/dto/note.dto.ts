import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateNoteDto {
  @IsOptional()
  @IsString()
  @MaxLength(160)
  title?: string;

  @IsString()
  rawContent!: string;

  @IsOptional()
  @IsBoolean()
  autoFormat?: boolean;
}

export class UpdateNoteDto {
  @IsOptional()
  @IsString()
  @MaxLength(160)
  title?: string;

  @IsOptional()
  @IsString()
  rawContent?: string;

  @IsOptional()
  @IsBoolean()
  autoFormat?: boolean;
}

