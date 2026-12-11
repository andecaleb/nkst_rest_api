import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class PaginationQueryDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}

export function buildPaginationMeta(total: number, page = 1, limit = 20) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    total,
    page,
    limit,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  };
}

export function resolveSliceArgs(
  rawPage?: unknown,
  rawLimit?: unknown,
  defaultLimit = 20,
): { page: number; limit: number; skip: number; take: number } {
  const parsedPage = Number(rawPage);
  const parsedLimit = Number(rawLimit);
  const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? Math.floor(parsedPage) : 1;
  const limit =
    Number.isFinite(parsedLimit) && parsedLimit >= 1
      ? Math.min(100, Math.floor(parsedLimit))
      : defaultLimit;
  return {
    page,
    limit,
    skip: (page - 1) * limit,
    take: limit,
  };
}
