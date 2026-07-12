import { Request, Response, NextFunction } from 'express';
import { AppError, ErrorCode } from '../constants/errors';
import { logger } from '../config/logger';
import { ZodError } from 'zod';

export const errorHandler = (
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  logger.error(`Error on path ${req.path}:`, err);

  // 1. Zod Shape Validation Errors
  if (err instanceof ZodError) {
    const fields: Record<string, string> = {};
    err.errors.forEach(e => {
      const pathStr = e.path.join('.');
      fields[pathStr] = e.message;
    });

    res.status(400).json({
      success: false,
      error: {
        code: ErrorCode.VALIDATION_ERROR,
        message: 'Request payload validation failed',
        fields
      }
    });
    return;
  }

  // 2. Custom AppErrors (includes Conflict, Forbidden, NotFound, etc.)
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        fields: err.fields
      }
    });
    return;
  }

  // 3. Prisma DB Errors
  if (err.code && typeof err.code === 'string' && err.code.startsWith('P')) {
    // Unique constraint violation (e.g. email, serial number, asset tag)
    if (err.code === 'P2002') {
      const target = err.meta?.target || [];
      const fields: Record<string, string> = {};
      target.forEach((f: string) => {
        fields[f] = `${f} must be unique.`;
      });

      res.status(409).json({
        success: false,
        error: {
          code: ErrorCode.CONFLICT,
          message: 'A record with duplicate unique fields already exists',
          fields
        }
      });
      return;
    }

    // Record not found
    if (err.code === 'P2025') {
      res.status(404).json({
        success: false,
        error: {
          code: ErrorCode.NOT_FOUND,
          message: err.meta?.cause || 'Record not found in database'
        }
      });
      return;
    }
  }

  // 4. Default Fallback Internal Server Error
  res.status(500).json({
    success: false,
    error: {
      code: ErrorCode.INTERNAL_SERVER_ERROR,
      message: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message
    }
  });
};
