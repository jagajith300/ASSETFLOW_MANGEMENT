import { Request, Response, NextFunction } from 'express';
import * as jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { UnauthorizedError } from '../constants/errors';
import { UserPayload } from '../interfaces';

export const authenticate = (req: Request, res: Response, next: NextFunction): void => {
  let authHeader = req.headers.authorization;

  // Fallback to query parameter for token extraction (e.g. CSV exports via window.open)
  if (!authHeader && req.query.Authorization && typeof req.query.Authorization === 'string') {
    authHeader = req.query.Authorization;
  }

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new UnauthorizedError('Missing or malformed Authorization header'));
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as UserPayload;
    req.user = decoded;
    next();
  } catch (err: any) {
    if (err.name === 'TokenExpiredError') {
      return next(new UnauthorizedError('Access token has expired'));
    }
    return next(new UnauthorizedError('Invalid access token'));
  }
};
