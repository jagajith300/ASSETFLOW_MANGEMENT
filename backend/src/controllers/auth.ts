import { Request, Response, NextFunction } from 'express';
import * as bcrypt from 'bcrypt';
import * as jwt from 'jsonwebtoken';
import * as crypto from 'crypto';
import { prisma } from '../config/db';
import { env } from '../config/env';
import { sendResponse } from '../utils/response';
import { BadRequestError, ConflictError, UnauthorizedError, ForbiddenError, NotFoundError } from '../constants/errors';
import { signupSchema, loginSchema, refreshSchema, promoteSchema } from '../validators/auth';
import { RoleName } from '@prisma/client';

// Helper to generate access and refresh tokens
const generateTokenPair = async (user: any) => {
  const employee = await prisma.employee.findUnique({
    where: { userId: user.id }
  });

  const payload = {
    id: user.id,
    email: user.email,
    roleId: user.roleId,
    roleName: user.role.name,
    employeeId: employee?.id || undefined
  };

  const accessToken = jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRY as jwt.SignOptions['expiresIn']
  });

  const rawRefreshToken = crypto.randomBytes(40).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');

  // Set refresh token expiry (default 7 days)
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7);

  // Store token hash in database
  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt
    }
  });

  return {
    accessToken,
    refreshToken: rawRefreshToken
  };
};

export const signup = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const validated = signupSchema.parse(req.body);

    // 1. Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: validated.email }
    });
    if (existingUser) {
      return next(new ConflictError('A user with this email address already exists'));
    }

    // 2. Check if employee code already exists
    const existingEmployee = await prisma.employee.findUnique({
      where: { employeeCode: validated.employeeCode }
    });
    if (existingEmployee) {
      return next(new ConflictError('An employee with this employee code already exists'));
    }

    // 3. Ensure default EMPLOYEE role exists even if seed data has not been loaded
    const employeeRole = await prisma.role.upsert({
      where: { name: RoleName.EMPLOYEE },
      update: {},
      create: {
        name: RoleName.EMPLOYEE,
        description: 'Standard employee who can view own assets, request transfers, and book resources'
      }
    });

    // 4. Create User and Employee in a transaction
    const passwordHash = await bcrypt.hash(validated.password, 12);
    
    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: validated.email,
          passwordHash,
          roleId: employeeRole.id
        },
        include: { role: true }
      });

      const employee = await tx.employee.create({
        data: {
          userId: user.id,
          employeeCode: validated.employeeCode,
          fullName: validated.fullName,
          designation: validated.designation,
          phone: validated.phone
        }
      });

      await tx.employeeProfile.create({
        data: {
          employeeId: employee.id
        }
      });

      return user;
    });

    const tokens = await generateTokenPair(result);
    sendResponse(res, 201, {
      user: {
        id: result.id,
        email: result.email,
        role: result.role.name
      },
      ...tokens
    });
  } catch (err) {
    next(err);
  }
};

export const login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const validated = loginSchema.parse(req.body);

    // 1. Fetch user
    const user = await prisma.user.findUnique({
      where: { email: validated.email },
      include: { role: true }
    });

    if (!user || !user.isActive || user.deletedAt) {
      return next(new UnauthorizedError('Invalid email or password'));
    }

    // 2. Verify password
    const isPasswordValid = await bcrypt.compare(validated.password, user.passwordHash);
    if (!isPasswordValid) {
      return next(new UnauthorizedError('Invalid email or password'));
    }

    // 3. Generate token pair
    const tokens = await generateTokenPair(user);
    
    // Update lastLoginAt
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() }
    });

    // Log login activity
    await prisma.activityLog.create({
      data: {
        actorUserId: user.id,
        role: user.role.name,
        action: 'LOGIN',
        entity: 'User',
        entityId: user.id
      }
    });

    sendResponse(res, 200, {
      user: {
        id: user.id,
        email: user.email,
        role: user.role.name
      },
      ...tokens
    });
  } catch (err) {
    next(err);
  }
};

export const rotateTokens = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const validated = refreshSchema.parse(req.body);
    const tokenHash = crypto.createHash('sha256').update(validated.refreshToken).digest('hex');

    // 1. Find the refresh token in the database
    const storedToken = await prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: { include: { role: true } } }
    });

    if (!storedToken) {
      return next(new UnauthorizedError('Invalid refresh token'));
    }

    // Reuse detection: if token is already revoked, revoke all tokens for this user!
    if (storedToken.revokedAt) {
      await prisma.refreshToken.updateMany({
        where: { userId: storedToken.userId },
        data: { revokedAt: new Date() }
      });
      return next(new UnauthorizedError('Refresh token has already been used. Revoking all sessions for security.'));
    }

    if (storedToken.expiresAt < new Date()) {
      return next(new UnauthorizedError('Refresh token has expired'));
    }

    // 2. Revoke the used refresh token
    await prisma.refreshToken.update({
      where: { id: storedToken.id },
      data: { revokedAt: new Date() }
    });

    // 3. Generate a new token pair
    const tokens = await generateTokenPair(storedToken.user);
    sendResponse(res, 200, tokens);
  } catch (err) {
    next(err);
  }
};

export const logout = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const validated = refreshSchema.parse(req.body);
    const tokenHash = crypto.createHash('sha256').update(validated.refreshToken).digest('hex');

    // Revoke the token
    await prisma.refreshToken.updateMany({
      where: { tokenHash },
      data: { revokedAt: new Date() }
    });

    sendResponse(res, 200, { message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
};

export const promoteUser = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const validated = promoteSchema.parse(req.body);

    // 1. Find employee
    const employee = await prisma.employee.findUnique({
      where: { id: validated.employeeId },
      include: { user: true }
    });
    if (!employee) {
      return next(new NotFoundError('Employee not found'));
    }

    // 2. Find target role
    const role = await prisma.role.findUnique({
      where: { name: validated.newRole }
    });
    if (!role) {
      return next(new BadRequestError(`Role ${validated.newRole} not found`));
    }

    // 3. Update user role
    const updatedUser = await prisma.user.update({
      where: { id: employee.userId },
      data: { roleId: role.id },
      include: { role: true }
    });

    // 4. Log promotion activity
    if (req.user) {
      await prisma.activityLog.create({
        data: {
          actorUserId: req.user.id,
          role: req.user.roleName,
          action: 'PROMOTE',
          entity: 'Employee',
          entityId: employee.id,
          previousValue: { role: employee.user.roleId },
          newValue: { role: role.id }
        }
      });
    }

    sendResponse(res, 200, {
      employeeId: employee.id,
      fullName: employee.fullName,
      email: employee.user.email,
      newRole: updatedUser.role.name
    });
  } catch (err) {
    next(err);
  }
};
