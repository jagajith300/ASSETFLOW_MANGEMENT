import { z } from 'zod';
import { DepartmentStatus } from '@prisma/client';

export const departmentCreateSchema = z.object({
  name: z.string().min(2, 'Department name must be at least 2 characters'),
  headId: z.string().uuid().optional().nullable(),
  parentId: z.string().uuid().optional().nullable(),
  status: z.nativeEnum(DepartmentStatus).optional()
});

export const departmentUpdateSchema = departmentCreateSchema.partial();

export const customFieldSchema = z.object({
  fieldName: z.string().min(1, 'Field name is required'),
  fieldType: z.enum(['TEXT', 'NUMBER', 'DATE', 'BOOLEAN', 'SELECT']),
  options: z.array(z.string()).optional().nullable(),
  isRequired: z.boolean().default(false)
});

export const categoryCreateSchema = z.object({
  name: z.string().min(2, 'Category name must be at least 2 characters'),
  description: z.string().optional().nullable(),
  customFields: z.array(customFieldSchema).optional()
});

export const categoryUpdateSchema = categoryCreateSchema.partial();

export const locationCreateSchema = z.object({
  name: z.string().min(2, 'Location name must be at least 2 characters'),
  address: z.string().optional().nullable()
});

export const locationUpdateSchema = locationCreateSchema.partial();

export const employeeUpdateSchema = z.object({
  fullName: z.string().min(2).optional(),
  designation: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  departmentId: z.string().uuid().optional().nullable(),
  address: z.string().optional().nullable(),
  emergencyContact: z.string().optional().nullable(),
  avatarUrl: z.string().optional().nullable()
});
