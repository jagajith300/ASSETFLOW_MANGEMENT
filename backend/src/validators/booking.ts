import { z } from 'zod';

export const resourceCreateSchema = z.object({
  name: z.string().min(2, 'Resource name must be at least 2 characters'),
  type: z.enum(['ROOM', 'VEHICLE', 'EQUIPMENT']),
  locationId: z.string().uuid().optional().nullable(),
  capacity: z.number().int().positive().optional().nullable()
});

export const resourceUpdateSchema = resourceCreateSchema.partial();

export const bookingCreateSchema = z.object({
  resourceId: z.string().uuid('Invalid resource ID'),
  startTime: z.string().refine((value) => !Number.isNaN(Date.parse(value)), {
    message: 'Start time must be a valid datetime string'
  }),
  endTime: z.string().refine((value) => !Number.isNaN(Date.parse(value)), {
    message: 'End time must be a valid datetime string'
  }),
  purpose: z.string().min(3, 'Purpose must be at least 3 characters long')
}).refine(data => new Date(data.startTime) < new Date(data.endTime), {
  message: 'End time must be after start time',
  path: ['endTime']
});
