import { Request, Response, NextFunction } from 'express';
import { ForbiddenError, UnauthorizedError } from '../constants/errors';
import { prisma } from '../config/db';
import { RoleName } from '@prisma/client';

export const authorize = (permissionCode: string) => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (!req.user) {
      return next(new UnauthorizedError('User not authenticated'));
    }

    // Admins bypass all permission checks
    if (req.user.roleName === RoleName.ADMIN) {
      return next();
    }

    try {
      const hasPermission = await prisma.rolePermission.findFirst({
        where: {
          roleId: req.user.roleId,
          permission: {
            code: permissionCode
          }
        }
      });

      if (!hasPermission) {
        return next(new ForbiddenError(`Missing required permission: ${permissionCode}`));
      }

      next();
    } catch (err) {
      next(err);
    }
  };
};
