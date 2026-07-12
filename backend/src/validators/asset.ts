import { z } from 'zod';
import { AssetStatus } from '@prisma/client';

export const assetCreateSchema = z.object({
  tag: z.string().min(2, 'Asset tag must be at least 2 characters'),
  name: z.string().min(2, 'Asset name must be at least 2 characters'),
  categoryId: z.string().uuid('Invalid category ID'),
  departmentId: z.string().uuid().optional().nullable(),
  locationId: z.string().uuid().optional().nullable(),
  serialNumber: z.string().optional().nullable(),
  purchaseDate: z.string().datetime({ offset: true }).or(z.string().date()).optional().nullable(),
  purchaseCost: z.number().nonnegative().optional().nullable(),
  warrantyExpiry: z.string().datetime({ offset: true }).or(z.string().date()).optional().nullable(),
  customFieldValues: z.record(z.any()).optional().default({}),
  vendorId: z.string().uuid().optional().nullable()
});

export const assetUpdateSchema = z.object({
  name: z.string().min(2).optional(),
  departmentId: z.string().uuid().optional().nullable(),
  locationId: z.string().uuid().optional().nullable(),
  status: z.nativeEnum(AssetStatus).optional(),
  serialNumber: z.string().optional().nullable(),
  purchaseDate: z.string().datetime({ offset: true }).or(z.string().date()).optional().nullable(),
  purchaseCost: z.number().nonnegative().optional().nullable(),
  warrantyExpiry: z.string().datetime({ offset: true }).or(z.string().date()).optional().nullable(),
  customFieldValues: z.record(z.any()).optional(),
  vendorId: z.string().uuid().optional().nullable()
});
