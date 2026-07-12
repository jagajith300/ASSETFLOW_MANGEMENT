import { Request, Response, NextFunction } from 'express';
import { prisma } from '../config/db';
import { sendResponse } from '../utils/response';
import { getPaginationOptions, getPaginationMeta } from '../utils/pagination';
import { BadRequestError, NotFoundError, ConflictError, ForbiddenError } from '../constants/errors';
import { resourceCreateSchema, resourceUpdateSchema, bookingCreateSchema } from '../validators/booking';
import { BookingStatus, BookingHistory, NotificationType } from '@prisma/client';

// ==================== RESOURCES ====================
export const createResource = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const validated = resourceCreateSchema.parse(req.body);

    const existing = await prisma.resource.findFirst({
      where: { name: validated.name, type: validated.type, deletedAt: null }
    });
    if (existing) return next(new ConflictError('A resource with this name and type already exists'));

    const resource = await prisma.resource.create({
      data: validated
    });
    sendResponse(res, 201, resource);
  } catch (err) {
    next(err);
  }
};

export const listResources = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { skip, take, orderBy } = getPaginationOptions(req, 'name');
    const type = req.query.type as string;

    const whereClause = {
      deletedAt: null,
      ...(type && { type })
    };

    const [resources, total] = await Promise.all([
      prisma.resource.findMany({
        where: whereClause,
        include: { location: true },
        skip,
        take,
        orderBy
      }),
      prisma.resource.count({ where: whereClause })
    ]);

    sendResponse(res, 200, resources, getPaginationMeta(req, total));
  } catch (err) {
    next(err);
  }
};

export const getResourceById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;
    const resource = await prisma.resource.findUnique({
      where: { id },
      include: { location: true }
    });
    if (!resource || resource.deletedAt) return next(new NotFoundError('Resource not found'));

    sendResponse(res, 200, resource);
  } catch (err) {
    next(err);
  }
};

export const updateResource = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;
    const validated = resourceUpdateSchema.parse(req.body);

    const resource = await prisma.resource.findUnique({ where: { id } });
    if (!resource || resource.deletedAt) return next(new NotFoundError('Resource not found'));

    const updated = await prisma.resource.update({
      where: { id },
      data: validated
    });
    sendResponse(res, 200, updated);
  } catch (err) {
    next(err);
  }
};

export const deleteResource = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;

    const resource = await prisma.resource.findUnique({
      where: { id },
      include: { bookings: { where: { status: BookingStatus.CONFIRMED, endTime: { gt: new Date() } } } }
    });

    if (!resource || resource.deletedAt) return next(new NotFoundError('Resource not found'));

    if (resource.bookings.length > 0) {
      return next(new ConflictError('Cannot delete resource because it has active future bookings'));
    }

    await prisma.resource.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false }
    });

    sendResponse(res, 200, { message: 'Resource soft deleted successfully' });
  } catch (err) {
    next(err);
  }
};

// ==================== BOOKINGS ====================
export const createBooking = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const validated = bookingCreateSchema.parse(req.body);

    // 1. Fetch resource and verify it is active
    const resource = await prisma.resource.findUnique({
      where: { id: validated.resourceId }
    });
    if (!resource || !resource.isActive || resource.deletedAt) {
      return next(new NotFoundError('Resource not found or is currently inactive'));
    }

    const start = new Date(validated.startTime);
    const end = new Date(validated.endTime);

    // 2. Maximum duration limit check from SystemSettings
    const maxDurationSetting = await prisma.systemSetting.findUnique({
      where: { key: 'booking.max_duration_hours' }
    });
    const maxHours = maxDurationSetting ? Number(maxDurationSetting.value) : 8;
    const durationHours = (end.getTime() - start.getTime()) / (1000 * 60 * 60);

    if (durationHours > maxHours) {
      return next(new BadRequestError(`Booking duration cannot exceed the system limit of ${maxHours} hours.`));
    }

    // 3. Overlap check validation
    const overlappingBooking = await prisma.booking.findFirst({
      where: {
        resourceId: validated.resourceId,
        status: BookingStatus.CONFIRMED,
        OR: [
          {
            startTime: { lt: end },
            endTime: { gt: start }
          }
        ]
      }
    });

    if (overlappingBooking) {
      return next(new ConflictError('This resource is already booked for the selected time slot.'));
    }

    // 4. Create booking
    const booking = await prisma.$transaction(async (tx) => {
      const b = await tx.booking.create({
        data: {
          resourceId: validated.resourceId,
          employeeId: req.user!.employeeId!,
          startTime: start,
          endTime: end,
          purpose: validated.purpose,
          status: BookingStatus.CONFIRMED
        }
      });

      // Write booking history
      await tx.bookingHistory.create({
        data: {
          bookingId: b.id,
          action: 'CREATED',
          actorUserId: req.user!.id
        }
      });

      return b;
    });

    sendResponse(res, 201, booking);
  } catch (err) {
    next(err);
  }
};

export const listBookings = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { skip, take, orderBy } = getPaginationOptions(req, 'startTime');
    const resourceId = req.query.resourceId as string;
    const employeeId = req.query.employeeId as string;

    const whereClause = {
      ...(resourceId && { resourceId }),
      ...(employeeId && { employeeId })
    };

    const [bookings, total] = await Promise.all([
      prisma.booking.findMany({
        where: whereClause,
        include: { resource: true, employee: true },
        skip,
        take,
        orderBy
      }),
      prisma.booking.count({ where: whereClause })
    ]);

    sendResponse(res, 200, bookings, getPaginationMeta(req, total));
  } catch (err) {
    next(err);
  }
};

export const getBookingById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;
    const booking = await prisma.booking.findUnique({
      where: { id },
      include: { resource: true, employee: true, history: true }
    });
    if (!booking) return next(new NotFoundError('Booking not found'));

    sendResponse(res, 200, booking);
  } catch (err) {
    next(err);
  }
};

export const cancelBooking = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;

    const booking = await prisma.booking.findUnique({
      where: { id },
      include: { employee: true, resource: true }
    });

    if (!booking) return next(new NotFoundError('Booking not found'));
    if (booking.status === BookingStatus.CANCELLED) {
      return next(new BadRequestError('Booking is already cancelled'));
    }

    // Auth check: only the creator of the booking or an admin/manager can cancel
    const isCreator = req.user!.employeeId === booking.employeeId;
    const isManager = req.user!.roleName === 'ADMIN' || req.user!.roleName === 'ASSET_MANAGER';

    if (!isCreator && !isManager) {
      return next(new ForbiddenError('You are not authorized to cancel this booking.'));
    }

    const cancelled = await prisma.$transaction(async (tx) => {
      const cb = await tx.booking.update({
        where: { id },
        data: { status: BookingStatus.CANCELLED }
      });

      // Write booking history
      await tx.bookingHistory.create({
        data: {
          bookingId: id,
          action: 'CANCELLED',
          actorUserId: req.user!.id
        }
      });

      // Notify the creator if cancelled by a manager
      if (!isCreator) {
        await tx.notification.create({
          data: {
            userId: booking.employee.userId,
            type: NotificationType.BOOKING_CANCELLED,
            title: 'Booking Cancelled by Admin',
            message: `Your booking for resource ${booking.resource.name} has been cancelled by an administrator.`,
            entityType: 'Booking',
            entityId: id
          }
        });
      }

      return cb;
    });

    sendResponse(res, 200, cancelled);
  } catch (err) {
    next(err);
  }
};
