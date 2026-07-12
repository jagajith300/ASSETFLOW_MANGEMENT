import { Request } from 'express';

export interface PaginationOptions {
  skip: number;
  take: number;
  orderBy: Record<string, 'asc' | 'desc'>;
}

export const getPaginationOptions = (req: Request, defaultSortBy: string = 'createdAt'): PaginationOptions => {
  const page = parseInt(req.query.page as string || '1', 10);
  const limit = Math.min(parseInt(req.query.limit as string || '20', 10), 100);
  const sortBy = (req.query.sortBy as string) || defaultSortBy;
  const sortOrder = ((req.query.sortOrder as string) || 'desc').toLowerCase() === 'asc' ? 'asc' : 'desc';

  const skip = (page - 1) * limit;
  const take = limit;
  const orderBy: Record<string, 'asc' | 'desc'> = { [sortBy]: sortOrder };

  return { skip, take, orderBy };
};

export const getPaginationMeta = (req: Request, total: number) => {
  const page = parseInt(req.query.page as string || '1', 10);
  const limit = Math.min(parseInt(req.query.limit as string || '20', 10), 100);

  return {
    page,
    limit,
    total
  };
};
