import { Request, Response, NextFunction } from 'express';
import { prisma } from '../config/db';
import { sendResponse } from '../utils/response';
import { getPaginationOptions, getPaginationMeta } from '../utils/pagination';
import { BadRequestError, NotFoundError, ConflictError, ForbiddenError } from '../constants/errors';
import { auditCycleCreateSchema, auditResultSubmitSchema } from '../validators/audit';
import { AuditCycleStatus, VerificationResult, AssetStatus, NotificationType, MaintenanceStatus } from '@prisma/client';

// ==================== AUDIT CYCLES ====================
export const createAuditCycle = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const validated = auditCycleCreateSchema.parse(req.body);

    const start = new Date(validated.startDate);
    const end = new Date(validated.endDate);

    if (start >= end) {
      return next(new BadRequestError('End date must be after start date.'));
    }

    const auditCycle = await prisma.$transaction(async (tx) => {
      // 1. Create Audit Cycle
      const cycle = await tx.auditCycle.create({
        data: {
          name: validated.name,
          departmentId: validated.departmentId,
          startDate: start,
          endDate: end,
          status: AuditCycleStatus.DRAFT
        }
      });

      // 2. Assign Auditors (AuditAssignment)
      for (const auditorId of validated.auditorIds) {
        const auditor = await tx.employee.findUnique({ where: { id: auditorId } });
        if (!auditor) throw new NotFoundError(`Auditor employee with ID ${auditorId} not found`);

        await tx.auditAssignment.create({
          data: {
            auditCycleId: cycle.id,
            employeeId: auditorId
          }
        });

        // Notify auditor
        await tx.notification.create({
          data: {
            userId: auditor.userId,
            type: NotificationType.AUDIT_ASSIGNED,
            title: 'Assigned to Audit Cycle',
            message: `You have been assigned to audit cycle ${cycle.name}.`,
            entityType: 'AuditCycle',
            entityId: cycle.id
          }
        });
      }

      // 3. Pre-fill Audit Results checklist for all assets in scope
      // If departmentId is specified, only audit assets of that department, else audit all assets
      const assets = await tx.asset.findMany({
        where: {
          deletedAt: null,
          ...(validated.departmentId && { departmentId: validated.departmentId })
        }
      });

      for (const asset of assets) {
        await tx.auditResult.create({
          data: {
            auditCycleId: cycle.id,
            assetId: asset.id,
            expectedLocationId: asset.locationId,
            verification: VerificationResult.NOT_CHECKED
          }
        });
      }

      return cycle;
    });

    const fullCycle = await prisma.auditCycle.findUnique({
      where: { id: auditCycle.id },
      include: { assignments: { include: { employee: true } }, results: true }
    });

    sendResponse(res, 201, fullCycle);
  } catch (err) {
    next(err);
  }
};

export const listAuditCycles = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { skip, take, orderBy } = getPaginationOptions(req, 'startDate');

    const [cycles, total] = await Promise.all([
      prisma.auditCycle.findMany({
        include: {
          assignments: { include: { employee: true } },
          _count: { select: { results: true } }
        },
        skip,
        take,
        orderBy
      }),
      prisma.auditCycle.count()
    ]);

    sendResponse(res, 200, cycles, getPaginationMeta(req, total));
  } catch (err) {
    next(err);
  }
};

export const getAuditCycleById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;

    const cycle = await prisma.auditCycle.findUnique({
      where: { id },
      include: {
        assignments: { include: { employee: true } },
        results: {
          include: {
            asset: {
              include: { category: true }
            }
          }
        },
        discrepancies: {
          include: {
            asset: true
          }
        }
      }
    });

    if (!cycle) return next(new NotFoundError('Audit cycle not found'));

    sendResponse(res, 200, cycle);
  } catch (err) {
    next(err);
  }
};

export const startAuditCycle = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;

    const cycle = await prisma.auditCycle.findUnique({ where: { id } });
    if (!cycle) return next(new NotFoundError('Audit cycle not found'));

    if (cycle.status !== AuditCycleStatus.DRAFT) {
      return next(new BadRequestError(`Audit cycle status is already ${cycle.status}`));
    }

    const updated = await prisma.auditCycle.update({
      where: { id },
      data: { status: AuditCycleStatus.IN_PROGRESS }
    });

    sendResponse(res, 200, updated);
  } catch (err) {
    next(err);
  }
};

export const submitAuditResult = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params; // Cycle ID
    const validated = auditResultSubmitSchema.parse(req.body);

    const cycle = await prisma.auditCycle.findUnique({
      where: { id },
      include: { assignments: true }
    });
    if (!cycle) return next(new NotFoundError('Audit cycle not found'));
    if (cycle.status !== AuditCycleStatus.IN_PROGRESS) {
      return next(new BadRequestError('Audit cycle is not in progress. Cannot submit results.'));
    }

    // Verify requesting employee is assigned as auditor, or is Admin/Asset Manager
    const isAssigned = cycle.assignments.some(a => a.employeeId === req.user!.employeeId);
    const isManager = req.user!.roleName === 'ADMIN' || req.user!.roleName === 'ASSET_MANAGER';

    if (!isAssigned && !isManager) {
      return next(new ForbiddenError('You are not authorized to log results for this audit cycle.'));
    }

    const result = await prisma.$transaction(async (tx) => {
      // 1. Upsert result
      const resVal = await tx.auditResult.upsert({
        where: {
          auditCycleId_assetId: {
            auditCycleId: id,
            assetId: validated.assetId
          }
        },
        update: {
          verification: validated.verification,
          expectedLocationId: validated.expectedLocationId,
          checkedByUserId: req.user!.id,
          checkedAt: new Date()
        },
        create: {
          auditCycleId: id,
          assetId: validated.assetId,
          verification: validated.verification,
          expectedLocationId: validated.expectedLocationId,
          checkedByUserId: req.user!.id,
          checkedAt: new Date()
        }
      });

      // 2. Manage discrepancies and asset statuses automatically
      // Remove old discrepancy if verified
      await tx.discrepancyReport.deleteMany({
        where: { auditCycleId: id, assetId: validated.assetId }
      });

      if (validated.verification === VerificationResult.MISSING) {
        await tx.discrepancyReport.create({
          data: {
            auditCycleId: id,
            assetId: validated.assetId,
            issue: 'MISSING'
          }
        });

        // Set asset status to LOST
        await tx.asset.update({
          where: { id: validated.assetId },
          data: { status: AssetStatus.LOST }
        });
      } else if (validated.verification === VerificationResult.DAMAGED) {
        await tx.discrepancyReport.create({
          data: {
            auditCycleId: id,
            assetId: validated.assetId,
            issue: 'DAMAGED'
          }
        });

        // Set asset status to UNDER_MAINTENANCE and trigger request
        await tx.asset.update({
          where: { id: validated.assetId },
          data: { status: AssetStatus.UNDER_MAINTENANCE }
        });

        await tx.maintenanceRequest.create({
          data: {
            assetId: validated.assetId,
            raisedByUserId: req.user!.id,
            issueSummary: `Auto-generated from audit verification: DAMAGED.`,
            description: `Audit discrepancy found in cycle: ${cycle.name}.`,
            status: MaintenanceStatus.PENDING,
            priority: 'NORMAL'
          }
        });
      } else if (validated.verification === VerificationResult.VERIFIED) {
        // Set back to available if it was lost/under maintenance
        const asset = await tx.asset.findUnique({ where: { id: validated.assetId } });
        if (asset && (asset.status === AssetStatus.LOST || asset.status === AssetStatus.UNDER_MAINTENANCE)) {
          await tx.asset.update({
            where: { id: validated.assetId },
            data: { status: AssetStatus.AVAILABLE }
          });
        }
      }

      return resVal;
    });

    sendResponse(res, 200, result);
  } catch (err) {
    next(err);
  }
};

export const lockAuditCycle = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;

    const cycle = await prisma.auditCycle.findUnique({
      where: { id },
      include: { results: true }
    });
    if (!cycle) return next(new NotFoundError('Audit cycle not found'));
    if (cycle.status === AuditCycleStatus.CLOSED) {
      return next(new BadRequestError('Audit cycle is already closed.'));
    }

    // Verify all pre-filled results are audited
    const unchecked = cycle.results.some(r => r.verification === VerificationResult.NOT_CHECKED);
    if (unchecked) {
      return next(new BadRequestError('Cannot lock audit cycle because some assets have not been verified yet.'));
    }

    const updated = await prisma.auditCycle.update({
      where: { id },
      data: { status: AuditCycleStatus.CLOSED }
    });

    sendResponse(res, 200, updated);
  } catch (err) {
    next(err);
  }
};
