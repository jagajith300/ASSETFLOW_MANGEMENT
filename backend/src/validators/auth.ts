import { z } from 'zod';
import { RoleName } from '@prisma/client';

export const signupSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters long'),
  fullName: z.string().min(2, 'Full name must be at least 2 characters long'),
  employeeCode: z.string().min(3, 'Employee code must be at least 3 characters long'),
  designation: z.string().optional(),
  phone: z.string().optional()
});

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required')
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required')
});

export const promoteSchema = z.object({
  employeeId: z.string().uuid('Invalid employee ID'),
  newRole: z.nativeEnum(RoleName, {
    errorMap: () => ({ message: 'Invalid role name. Must be ADMIN, ASSET_MANAGER, DEPARTMENT_HEAD, or EMPLOYEE' })
  })
});
