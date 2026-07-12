import { Request, Response, NextFunction } from 'express';
import { prisma } from '../config/db';
import { sendResponse } from '../utils/response';
import { BadRequestError, NotFoundError, ConflictError, ForbiddenError, UnprocessableEntityError } from '../constants/errors';
import { allocationCreateSchema, returnProcessSchema, transferCreateSchema, transferDecisionSchema } from '../validators/allocation';
import { AssetStatus, AllocationStatus, TransferStatus, ApprovalDecision, ReturnCondition, MaintenanceStatus, NotificationType } from '@prisma/client';

// ==================== ALLOCATIONS ====================
export const allocateAsset = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const validated = allocationCreateSchema.parse(req.body);

    const asset = await prisma.asset.findUnique({ where: { id: validated.assetId } });
    if (!asset || asset.deletedAt) return next(new NotFoundError('Asset not found'));

    // Check if double-allocated or not available
    if (asset.status !== AssetStatus.AVAILABLE && asset.status !== AssetStatus.RESERVED) {
      return next(new ConflictError(`Asset is currently in '${asset.status}' status and cannot be allocated.`));
    }

    const employee = await prisma.employee.findUnique({ where: { id: validated.employeeId } });
    if (!employee || employee.deletedAt) return next(new NotFoundError('Employee not found'));

    const allocation = await prisma.$transaction(async (tx) => {
      // 1. Create Allocation record
      const alloc = await tx.assetAllocation.create({
        data: {
          assetId: validated.assetId,
          employeeId: validated.employeeId,
          expectedReturnAt: validated.expectedReturnAt ? new Date(validated.expectedReturnAt) : null,
          status: AllocationStatus.ACTIVE
        }
      });

      // 2. Update Asset status
      await tx.asset.update({
        where: { id: validated.assetId },
        data: { status: AssetStatus.ALLOCATED }
      });

      // 3. Write to append-only AllocationHistory ledger
      await tx.allocationHistory.create({
        data: {
          allocationId: alloc.id,
          action: 'ALLOCATED',
          actorUserId: req.user!.id,
          note: validated.note || 'Direct allocation assignment'
        }
      });

      // 4. Send notification
      await tx.notification.create({
        data: {
          userId: employee.userId,
          type: NotificationType.ASSET_ASSIGNED,
          title: 'Asset Allocated',
          message: `Asset ${asset.name} (${asset.tag}) has been allocated to you.`,
          entityType: 'AssetAllocation',
          entityId: alloc.id
        }
      });

      return alloc;
    });

    sendResponse(res, 201, allocation);
  } catch (err) {
    next(err);
  }
};

export const returnAsset = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const validated = returnProcessSchema.parse(req.body);

    const asset = await prisma.asset.findUnique({
      where: { id: validated.assetId },
      include: { qrCode: true }
    });
    if (!asset || asset.deletedAt) return next(new NotFoundError('Asset not found'));

    // Find active allocation
    const activeAlloc = await prisma.assetAllocation.findFirst({
      where: {
        assetId: validated.assetId,
        status: AllocationStatus.ACTIVE
      },
      include: { employee: true }
    });

    if (!activeAlloc) {
      return next(new NotFoundError('No active allocation found for this asset.'));
    }

    const returnResult = await prisma.$transaction(async (tx) => {
      // 1. Update active allocation status to RETURNED
      const updatedAlloc = await tx.assetAllocation.update({
        where: { id: activeAlloc.id },
        data: {
          status: AllocationStatus.RETURNED,
          returnedAt: new Date()
        }
      });

      // 2. Create Return record
      const ret = await tx.return.create({
        data: {
          assetId: validated.assetId,
          allocationId: activeAlloc.id,
          returnedById: activeAlloc.employeeId,
          condition: validated.condition,
          notes: validated.notes
        }
      });

      // 3. Determine new Asset Status & trigger maintenance if DAMAGED
      let nextStatus: AssetStatus = AssetStatus.AVAILABLE;
      if (validated.condition === ReturnCondition.LOST) {
        nextStatus = AssetStatus.LOST;
      } else if (validated.condition === ReturnCondition.DAMAGED) {
        nextStatus = AssetStatus.UNDER_MAINTENANCE;

        // Auto-create pending Maintenance Request
        await tx.maintenanceRequest.create({
          data: {
            assetId: validated.assetId,
            raisedByUserId: req.user!.id,
            issueSummary: `Auto-generated from returned asset. Condition: DAMAGED.`,
            description: validated.notes || 'Asset returned damaged.',
            status: MaintenanceStatus.PENDING,
            priority: 'NORMAL'
          }
        });
      }

      // Update Asset Status
      await tx.asset.update({
        where: { id: validated.assetId },
        data: { status: nextStatus }
      });

      // 4. Log to history
      await tx.allocationHistory.create({
        data: {
          allocationId: activeAlloc.id,
          action: 'RETURNED',
          actorUserId: req.user!.id,
          note: `Returned in ${validated.condition} condition. ${validated.notes || ''}`
        }
      });

      return ret;
    });

    sendResponse(res, 200, returnResult);
  } catch (err) {
    next(err);
  }
};

// ==================== TRANSFERS ====================
export const requestTransfer = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const validated = transferCreateSchema.parse(req.body);

    const asset = await prisma.asset.findUnique({ where: { id: validated.assetId } });
    if (!asset || asset.deletedAt) return next(new NotFoundError('Asset not found'));

    // Find active allocation to check who currently holds it
    const activeAlloc = await prisma.assetAllocation.findFirst({
      where: { assetId: validated.assetId, status: AllocationStatus.ACTIVE },
      include: { employee: true }
    });

    if (!activeAlloc) {
      return next(new BadRequestError('Asset has no active allocation and cannot be transferred.'));
    }

    const toEmployee = await prisma.employee.findUnique({ where: { id: validated.toEmployeeId } });
    if (!toEmployee || toEmployee.deletedAt) return next(new NotFoundError('Recipient employee not found'));

    // Check permissions: requesting employee must be either the current holder, department head, or admin
    const currentHolderUserId = activeAlloc.employee.userId;
    const isHolder = req.user!.id === currentHolderUserId;
    const isManager = req.user!.roleName === 'ADMIN' || req.user!.roleName === 'ASSET_MANAGER';

    // If not holder or manager, check if they are the department head of the current holder
    let isDeptHead = false;
    if (activeAlloc.employee.departmentId) {
      const dept = await prisma.department.findUnique({
        where: { id: activeAlloc.employee.departmentId }
      });
      if (dept && dept.headId === req.user!.employeeId) {
        isDeptHead = true;
      }
    }

    if (!isHolder && !isManager && !isDeptHead) {
      return next(new ForbiddenError('You are not authorized to transfer this asset. Only the current holder, department head, or an asset manager can initiate a transfer.'));
    }

    const transfer = await prisma.transferRequest.create({
      data: {
        assetId: validated.assetId,
        fromEmployeeId: activeAlloc.employeeId,
        toEmployeeId: validated.toEmployeeId,
        reason: validated.reason,
        status: TransferStatus.PENDING
      }
    });

    // Notify recipient and asset managers / head
    await prisma.notification.create({
      data: {
        userId: toEmployee.userId,
        type: NotificationType.TRANSFER_APPROVED, // using existing type for general transfer notif
        title: 'Asset Transfer Requested',
        message: `A transfer request for asset ${asset.name} (${asset.tag}) has been initiated.`,
        entityType: 'TransferRequest',
        entityId: transfer.id
      }
    });

    sendResponse(res, 201, transfer);
  } catch (err) {
    next(err);
  }
};

export const handleTransferDecision = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;
    const validated = transferDecisionSchema.parse(req.body);

    const transfer = await prisma.transferRequest.findUnique({
      where: { id },
      include: {
        asset: true,
        fromEmployee: true,
        toEmployee: true
      }
    });

    if (!transfer) return next(new NotFoundError('Transfer request not found'));
    if (transfer.status !== TransferStatus.PENDING) {
      return next(new BadRequestError(`Transfer request is already ${transfer.status}`));
    }

    const decisionResult = await prisma.$transaction(async (tx) => {
      // 1. Create Approval record
      await tx.transferApproval.create({
        data: {
          transferRequestId: id,
          approverUserId: req.user!.id,
          decision: validated.decision,
          comment: validated.comment
        }
      });

      if (validated.decision === ApprovalDecision.APPROVED) {
        // Find the active allocation
        const activeAlloc = await tx.assetAllocation.findFirst({
          where: {
            assetId: transfer.assetId,
            status: AllocationStatus.ACTIVE
          }
        });

        if (activeAlloc) {
          // A. Mark old allocation as TRANSFERRED
          await tx.assetAllocation.update({
            where: { id: activeAlloc.id },
            data: {
              status: AllocationStatus.TRANSFERRED,
              returnedAt: new Date()
            }
          });

          // Log in old allocation history
          await tx.allocationHistory.create({
            data: {
              allocationId: activeAlloc.id,
              action: 'TRANSFERRED',
              actorUserId: req.user!.id,
              note: `Approved transfer to ${transfer.toEmployee.fullName}. ${validated.comment || ''}`
            }
          });
        }

        // B. Create new Allocation for recipient
        const newAlloc = await tx.assetAllocation.create({
          data: {
            assetId: transfer.assetId,
            employeeId: transfer.toEmployeeId,
            status: AllocationStatus.ACTIVE
          }
        });

        // Log in new allocation history
        await tx.allocationHistory.create({
          data: {
            allocationId: newAlloc.id,
            action: 'ALLOCATED',
            actorUserId: req.user!.id,
            note: `Allocated via transfer request approval. Previous holder: ${transfer.fromEmployee.fullName}.`
          }
        });

        // C. Keep asset status as ALLOCATED
        await tx.asset.update({
          where: { id: transfer.assetId },
          data: { status: AssetStatus.ALLOCATED }
        });

        // Update Transfer Request Status
        const updatedReq = await tx.transferRequest.update({
          where: { id },
          data: { status: TransferStatus.APPROVED }
        });

        // Notify recipient
        await tx.notification.create({
          data: {
            userId: transfer.toEmployee.userId,
            type: NotificationType.TRANSFER_APPROVED,
            title: 'Asset Transfer Approved',
            message: `Transfer of asset ${transfer.asset.name} to you has been approved.`,
            entityType: 'AssetAllocation',
            entityId: newAlloc.id
          }
        });

        return updatedReq;
      } else {
        // REJECTED
        const updatedReq = await tx.transferRequest.update({
          where: { id },
          data: { status: TransferStatus.REJECTED }
        });

        // Notify initiator
        await tx.notification.create({
          data: {
            userId: transfer.fromEmployee.userId,
            type: NotificationType.TRANSFER_REJECTED,
            title: 'Asset Transfer Rejected',
            message: `Transfer request of asset ${transfer.asset.name} has been rejected.`,
            entityType: 'TransferRequest',
            entityId: id
          }
        });

        return updatedReq;
      }
    });

    sendResponse(res, 200, decisionResult);
  } catch (err) {
    next(err);
  }
};

export const listTransfers = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const transfers = await prisma.transferRequest.findMany({
      where: { status: 'PENDING' },
      include: {
        asset: true,
        fromEmployee: true,
        toEmployee: true
      },
      orderBy: { createdAt: 'desc' }
    });
    sendResponse(res, 200, transfers);
  } catch (err) {
    next(err);
  }
};

