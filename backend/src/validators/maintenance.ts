import { z } from 'zod';
import { MaintenanceStatus, ApprovalDecision } from '@prisma/client';

export const technicianCreateSchema = z.object({
  fullName: z.string().min(2, 'Technician full name is required'),
  specialty: z.string().optional().nullable(),
  phone: z.string().optional().nullable()
});

export const requestCreateSchema = z.object({
  assetId: z.string().uuid('Invalid asset ID'),
  issueSummary: z.string().min(5, 'Issue summary must be at least 5 characters long'),
  description: z.string().optional(),
  priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT']).default('NORMAL')
});

export const approvalSchema = z.object({
  decision: z.nativeEnum(ApprovalDecision, {
    errorMap: () => ({ message: 'Decision must be APPROVED or REJECTED' })
  }),
  comment: z.string().optional()
});

export const assignTechnicianSchema = z.object({
  technicianId: z.string().uuid('Invalid technician ID')
});

export const statusUpdateSchema = z.object({
  status: z.nativeEnum(MaintenanceStatus, {
    errorMap: () => ({ message: 'Invalid maintenance status' })
  }),
  note: z.string().optional()
});
