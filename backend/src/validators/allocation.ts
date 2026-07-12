import { z } from 'zod';
import { ReturnCondition, ApprovalDecision } from '@prisma/client';

export const allocationCreateSchema = z.object({
  assetId: z.string().uuid('Invalid asset ID'),
  employeeId: z.string().uuid('Invalid employee ID'),
  expectedReturnAt: z.string().datetime({ offset: true }).or(z.string().date()).optional().nullable(),
  note: z.string().optional()
});

export const returnProcessSchema = z.object({
  assetId: z.string().uuid('Invalid asset ID'),
  condition: z.nativeEnum(ReturnCondition, {
    errorMap: () => ({ message: 'Condition must be GOOD, DAMAGED, or LOST' })
  }),
  notes: z.string().optional()
});

export const transferCreateSchema = z.object({
  assetId: z.string().uuid('Invalid asset ID'),
  toEmployeeId: z.string().uuid('Invalid employee ID'),
  reason: z.string().min(5, 'Reason must be at least 5 characters long')
});

export const transferDecisionSchema = z.object({
  decision: z.nativeEnum(ApprovalDecision, {
    errorMap: () => ({ message: 'Decision must be APPROVED or REJECTED' })
  }),
  comment: z.string().optional()
});
