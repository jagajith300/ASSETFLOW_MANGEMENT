import { Request, Response, NextFunction } from 'express';
import { prisma } from '../config/db';
import { sendResponse } from '../utils/response';
import { getPaginationOptions, getPaginationMeta } from '../utils/pagination';
import { BadRequestError, NotFoundError, ConflictError } from '../constants/errors';
import {
  technicianCreateSchema,
  requestCreateSchema,
  approvalSchema,
  assignTechnicianSchema,
  statusUpdateSchema
} from '../validators/maintenance';
import { MaintenanceStatus, ApprovalDecision, AssetStatus, NotificationType } from '@prisma/client';

// ==================== TECHNICIANS ====================
export const createTechnician = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const validated = technicianCreateSchema.parse(req.body);

    const tech = await prisma.technician.create({
      data: validated
    });
    sendResponse(res, 201, tech);
  } catch (err) {
    next(err);
  }
};

export const listTechnicians = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const techs = await prisma.technician.findMany({
      where: { isActive: true }
    });
    sendResponse(res, 200, techs);
  } catch (err) {
    next(err);
  }
};

// ==================== MAINTENANCE REQUESTS ====================
export const createMaintenanceRequest = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const validated = requestCreateSchema.parse(req.body);

    const asset = await prisma.asset.findUnique({ where: { id: validated.assetId } });
    if (!asset || asset.deletedAt) return next(new NotFoundError('Asset not found'));

    // Create the request
    const maintRequest = await prisma.$transaction(async (tx) => {
      const mr = await tx.maintenanceRequest.create({
        data: {
          assetId: validated.assetId,
          raisedByUserId: req.user!.id,
          issueSummary: validated.issueSummary,
          description: validated.description,
          status: MaintenanceStatus.PENDING,
          priority: validated.priority
        }
      });

      // Update asset status to under maintenance or keep track
      await tx.asset.update({
        where: { id: validated.assetId },
        data: { status: AssetStatus.UNDER_MAINTENANCE }
      });

      // Write initial history log
      await tx.maintenanceHistory.create({
        data: {
          maintenanceRequestId: mr.id,
          toStatus: MaintenanceStatus.PENDING,
          actorUserId: req.user!.id,
          note: 'Maintenance request opened'
        }
      });

      return mr;
    });

    await prisma.activityLog.create({
      data: {
        actorUserId: req.user!.id,
        role: req.user!.roleName,
        action: 'CREATE',
        entity: 'MaintenanceRequest',
        entityId: maintRequest.id
      }
    });

    sendResponse(res, 201, maintRequest);
  } catch (err) {
    next(err);
  }
};

export const listMaintenanceRequests = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { skip, take, orderBy } = getPaginationOptions(req, 'createdAt');
    const status = req.query.status as MaintenanceStatus;
    const priority = req.query.priority as string;

    const whereClause = {
      ...(status && { status }),
      ...(priority && { priority })
    };

    const [requests, total] = await Promise.all([
      prisma.maintenanceRequest.findMany({
        where: whereClause,
        include: {
          asset: true,
          approvals: true,
          assignments: {
            include: { technician: true }
          }
        },
        skip,
        take,
        orderBy
      }),
      prisma.maintenanceRequest.count({ where: whereClause })
    ]);

    sendResponse(res, 200, requests, getPaginationMeta(req, total));
  } catch (err) {
    next(err);
  }
};

export const getMaintenanceRequestById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;

    const request = await prisma.maintenanceRequest.findUnique({
      where: { id },
      include: {
        asset: true,
        approvals: true,
        assignments: { include: { technician: true } },
        history: true,
        comments: {
          include: {
            user: {
              select: {
                email: true,
                employee: { select: { fullName: true } }
              }
            }
          },
          orderBy: { createdAt: 'asc' }
        },
        attachments: {
          orderBy: { createdAt: 'desc' }
        }
      }
    });

    if (!request) return next(new NotFoundError('Maintenance request not found'));

    sendResponse(res, 200, request);
  } catch (err) {
    next(err);
  }
};

export const handleMaintenanceApproval = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;
    const validated = approvalSchema.parse(req.body);

    const request = await prisma.maintenanceRequest.findUnique({
      where: { id },
      include: { asset: true }
    });

    if (!request) return next(new NotFoundError('Maintenance request not found'));
    if (request.status !== MaintenanceStatus.PENDING) {
      return next(new BadRequestError(`Request is already ${request.status}`));
    }

    const updatedRequest = await prisma.$transaction(async (tx) => {
      // 1. Create approval entry
      await tx.maintenanceApproval.create({
        data: {
          maintenanceRequestId: id,
          approverUserId: req.user!.id,
          decision: validated.decision,
          comment: validated.comment
        }
      });

      const nextStatus = validated.decision === ApprovalDecision.APPROVED
        ? MaintenanceStatus.APPROVED
        : MaintenanceStatus.REJECTED;

      // Update maintenance status
      const updated = await tx.maintenanceRequest.update({
        where: { id },
        data: { status: nextStatus }
      });

      // Write history log
      await tx.maintenanceHistory.create({
        data: {
          maintenanceRequestId: id,
          fromStatus: MaintenanceStatus.PENDING,
          toStatus: nextStatus,
          actorUserId: req.user!.id,
          note: `Approval decision: ${validated.decision}. Comment: ${validated.comment || ''}`
        }
      });

      // If rejected, set asset status back to AVAILABLE
      if (validated.decision === ApprovalDecision.REJECTED) {
        await tx.asset.update({
          where: { id: request.assetId },
          data: { status: AssetStatus.AVAILABLE }
        });
      }

      return updated;
    });

    sendResponse(res, 200, updatedRequest);
  } catch (err) {
    next(err);
  }
};

export const assignTechnician = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;
    const validated = assignTechnicianSchema.parse(req.body);

    const request = await prisma.maintenanceRequest.findUnique({ where: { id } });
    if (!request) return next(new NotFoundError('Maintenance request not found'));

    // Must be approved before assigning
    if (request.status !== MaintenanceStatus.APPROVED && request.status !== MaintenanceStatus.PENDING) {
      return next(new BadRequestError(`Cannot assign technician when status is ${request.status}`));
    }

    const technician = await prisma.technician.findUnique({ where: { id: validated.technicianId } });
    if (!technician || !technician.isActive) return next(new NotFoundError('Technician not found or is currently inactive'));

    const updated = await prisma.$transaction(async (tx) => {
      // Create assignment record
      await tx.maintenanceAssignment.create({
        data: {
          maintenanceRequestId: id,
          technicianId: validated.technicianId
        }
      });

      // Update status to ASSIGNED
      const u = await tx.maintenanceRequest.update({
        where: { id },
        data: { status: MaintenanceStatus.ASSIGNED }
      });

      // Write history log
      await tx.maintenanceHistory.create({
        data: {
          maintenanceRequestId: id,
          fromStatus: request.status,
          toStatus: MaintenanceStatus.ASSIGNED,
          actorUserId: req.user!.id,
          note: `Assigned to technician: ${technician.fullName}`
        }
      });

      return u;
    });

    await prisma.activityLog.create({
      data: {
        actorUserId: req.user!.id,
        role: req.user!.roleName,
        action: 'UPDATE',
        entity: 'MaintenanceRequest',
        entityId: id
      }
    });

    await prisma.notification.create({
      data: {
        userId: request.raisedByUserId,
        type: NotificationType.ASSET_ASSIGNED,
        title: 'Technician Assigned',
        message: `Technician ${technician.fullName} has been assigned to your maintenance request.`,
        entityType: 'MaintenanceRequest',
        entityId: id
      }
    });

    sendResponse(res, 200, updated);
  } catch (err) {
    next(err);
  }
};

export const updateMaintenanceStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;
    const validated = statusUpdateSchema.parse(req.body);

    const request = await prisma.maintenanceRequest.findUnique({
      where: { id },
      include: { asset: true }
    });
    if (!request) return next(new NotFoundError('Maintenance request not found'));

    const updated = await prisma.$transaction(async (tx) => {
      const u = await tx.maintenanceRequest.update({
        where: { id },
        data: { status: validated.status }
      });

      // Log history
      await tx.maintenanceHistory.create({
        data: {
          maintenanceRequestId: id,
          fromStatus: request.status,
          toStatus: validated.status,
          actorUserId: req.user!.id,
          note: validated.note || `Status transition to ${validated.status}`
        }
      });

      // If resolved or cancelled, reset the asset status back to AVAILABLE
      if (validated.status === MaintenanceStatus.RESOLVED || validated.status === MaintenanceStatus.CANCELLED) {
        await tx.asset.update({
          where: { id: request.assetId },
          data: { status: AssetStatus.AVAILABLE }
        });

        // If resolved, mark assignment completed
        if (validated.status === MaintenanceStatus.RESOLVED) {
          await tx.maintenanceAssignment.updateMany({
            where: { maintenanceRequestId: id, completedAt: null },
            data: { completedAt: new Date() }
          });
        }
      }

      return u;
    });

    await prisma.activityLog.create({
      data: {
        actorUserId: req.user!.id,
        role: req.user!.roleName,
        action: 'UPDATE',
        entity: 'MaintenanceRequest',
        entityId: id
      }
    });

    await prisma.notification.create({
      data: {
        userId: request.raisedByUserId,
        type: validated.status === MaintenanceStatus.RESOLVED ? NotificationType.MAINTENANCE_COMPLETED : NotificationType.MAINTENANCE_APPROVED,
        title: `Maintenance Request ${validated.status.toLowerCase()}`,
        message: `Your maintenance request status has been updated to ${validated.status.toLowerCase()}.`,
        entityType: 'MaintenanceRequest',
        entityId: id
      }
    });

    sendResponse(res, 200, updated);
  } catch (err) {
    next(err);
  }
};

export const addMaintenanceComment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params; // maintenanceRequestId
    const { comment } = req.body;

    if (!comment || comment.trim() === '') {
      return next(new BadRequestError('Comment text is required'));
    }

    const mr = await prisma.maintenanceRequest.findUnique({ where: { id } });
    if (!mr) return next(new NotFoundError('Maintenance request not found'));

    const comm = await prisma.maintenanceComment.create({
      data: {
        maintenanceRequestId: id,
        userId: req.user!.id,
        comment
      },
      include: {
        user: {
          select: { email: true, employee: { select: { fullName: true } } }
        }
      }
    });

    sendResponse(res, 201, comm);
  } catch (err) {
    next(err);
  }
};

export const addMaintenanceAttachment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params; // maintenanceRequestId
    const { fileName, url } = req.body;

    if (!fileName || !url) {
      return next(new BadRequestError('File name and URL are required'));
    }

    const mr = await prisma.maintenanceRequest.findUnique({ where: { id } });
    if (!mr) return next(new NotFoundError('Maintenance request not found'));

    const attach = await prisma.maintenanceAttachment.create({
      data: {
        maintenanceRequestId: id,
        fileName,
        url
      }
    });

    sendResponse(res, 201, attach);
  } catch (err) {
    next(err);
  }
};
