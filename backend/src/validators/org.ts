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
  address: z.string().optional().nullable(),
  buildingId: z.string().uuid().optional().nullable(),
  floorId: z.string().uuid().optional().nullable()
});

export const locationUpdateSchema = locationCreateSchema.partial();

export const employeeUpdateSchema = z.object({
  fullName: z.string().min(2).optional(),
  designation: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  departmentId: z.string().uuid().optional().nullable(),
  address: z.string().optional().nullable(),
  emergencyContact: z.string().optional().nullable(),
  avatarUrl: z.string().optional().nullable(),
  isActive: z.boolean().optional()
});

export const buildingCreateSchema = z.object({
  name: z.string().min(2, 'Building name must be at least 2 characters'),
  address: z.string().optional().nullable()
});
export const buildingUpdateSchema = buildingCreateSchema.partial();

export const floorCreateSchema = z.object({
  name: z.string().min(1, 'Floor name is required'),
  buildingId: z.string().uuid('Invalid building ID')
});
export const floorUpdateSchema = floorCreateSchema.partial();

export const vendorCreateSchema = z.object({
  name: z.string().min(2, 'Vendor name must be at least 2 characters'),
  contactInfo: z.string().optional().nullable()
});
export const vendorUpdateSchema = vendorCreateSchema.partial();

export const systemSettingUpdateSchema = z.object({
  key: z.string().min(1, 'Key is required'),
  value: z.any()
});
