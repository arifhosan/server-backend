import { BadRequestException, PipeTransform } from '@nestjs/common';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
  NotEquals,
  ValidateNested,
} from 'class-validator';
import type { PutMonthInput } from './expenses.types';

/** Month key on the wire. */
export const YM = /^\d{4}-(0[1-9]|1[0-2])$/;

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
const MONEY = { maxDecimalPlaces: 2 };

export class ParseYmPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!YM.test(value)) throw new BadRequestException('month must be YYYY-MM');
    return value;
  }
}

export class PutItemDto {
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  label: string;

  @Transform(trim)
  @IsString()
  @Length(1, 50)
  category: string;

  @Type(() => Number)
  @IsNumber(MONEY)
  @Min(-1_000_000)
  @Max(1_000_000)
  @NotEquals(0)
  amount: number;
}

export class PutMonthDto implements PutMonthInput {
  @Type(() => Number)
  @IsNumber(MONEY)
  @Min(0)
  @Max(1_000_000)
  income: number;

  @Type(() => Number)
  @IsNumber(MONEY)
  @Min(0)
  @Max(1_000_000)
  totalSpending: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string | null;

  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => PutItemDto)
  items: PutItemDto[];
}

export class RenameCategoryDto {
  @Transform(trim)
  @IsString()
  @Length(1, 50)
  from: string;

  @Transform(trim)
  @IsString()
  @Length(1, 50)
  to: string;
}
