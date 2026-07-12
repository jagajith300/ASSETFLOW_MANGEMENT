import { z } from 'zod';
import { VerificationResult } from '@prisma/client';

export const auditCycleCreateSchema = z.object({
  name: z.string().min(2, 'Audit cycle name must be at least 2 characters'),
  departmentId: z.string().uuid().optional().nullable(),
  startDate: z.string().datetime({ offset: true }).or(z.string().date()),
  endDate: z.string().datetime({ offset: true }).or(z.string().date()),
  auditorIds: z.array(z.string().uuid()).min(1, 'At least one auditor must be assigned')
});

export const auditResultSubmitSchema = z.object({
  assetId: z.string().uuid('Invalid asset ID'),
  verification: z.nativeEnum(VerificationResult, {
    errorMap: () => ({ message: 'Verification must be VERIFIED, MISSING, DAMAGED, or NOT_CHECKED' })
  }),
  expectedLocationId: z.string().uuid().optional().nullable()
});
