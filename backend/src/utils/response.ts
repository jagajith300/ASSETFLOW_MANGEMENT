import { Response } from 'express';

export const sendResponse = (
  res: Response,
  statusCode: number,
  data: any,
  meta?: { page: number; limit: number; total: number }
): void => {
  res.status(statusCode).json({
    success: true,
    data,
    ...(meta && { meta })
  });
};
