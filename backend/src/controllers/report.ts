import { Request, Response, NextFunction } from 'express';
import { prisma } from '../config/db';
import { sendResponse } from '../utils/response';
import { AssetStatus, MaintenanceStatus, BookingStatus } from '@prisma/client';
import { logger } from '../config/logger';
import { NotFoundError } from '../constants/errors';

// Helper to convert arrays to standard CSV
const convertToCSV = (headers: string[], rows: any[][]): string => {
  const csvRows = [headers.join(',')];
  for (const row of rows) {
    const values = row.map(val => {
      if (val === null || val === undefined) return '';
      const stringified = String(val).replace(/"/g, '""');
      return stringified.includes(',') || stringified.includes('\n') || stringified.includes('"')
        ? `"${stringified}"`
        : stringified;
    });
    csvRows.push(values.join(','));
  }
  return csvRows.join('\n');
};

// ==================== DASHBOARD STATS ====================
export const getDashboardStats = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const [
      totalAssets,
      availableAssets,
      allocatedAssets,
      maintenanceAssets,
      lostAssets,
      pendingMaintenance,
      activeBookings,
      pendingTransfers,
      overdueReturnsCount,
      resourcesAvailableCount,
      upcomingAuditsCount
    ] = await Promise.all([
      prisma.asset.count({ where: { deletedAt: null } }),
      prisma.asset.count({ where: { status: AssetStatus.AVAILABLE, deletedAt: null } }),
      prisma.asset.count({ where: { status: AssetStatus.ALLOCATED, deletedAt: null } }),
      prisma.asset.count({ where: { status: AssetStatus.UNDER_MAINTENANCE, deletedAt: null } }),
      prisma.asset.count({ where: { status: AssetStatus.LOST, deletedAt: null } }),
      prisma.maintenanceRequest.count({ where: { status: MaintenanceStatus.PENDING } }),
      prisma.booking.count({ where: { status: BookingStatus.CONFIRMED, endTime: { gt: new Date() } } }),
      prisma.transferRequest.count({ where: { status: 'PENDING' } }),
      prisma.assetAllocation.count({
        where: {
          expectedReturnAt: { lt: new Date() },
          returnedAt: null,
          status: 'ACTIVE'
        }
      }),
      prisma.resource.count({ where: { isActive: true } }),
      prisma.auditCycle.count({ where: { status: { not: 'CLOSED' } } })
    ]);

    const stats = {
      totalAssets,
      availableAssets,
      allocatedAssets,
      maintenanceAssets,
      lostAssets,
      pendingMaintenance,
      activeBookings,
      pendingTransfers,
      overdueReturnsCount,
      resourcesAvailableCount,
      upcomingAuditsCount
    };

    // Cache stats in DashboardMetric table for redundancy
    await prisma.dashboardMetric.upsert({
      where: { metricKey: 'dashboard.stats' },
      update: { metricValue: stats, computedAt: new Date() },
      create: { metricKey: 'dashboard.stats', metricValue: stats }
    });

    sendResponse(res, 200, stats);
  } catch (err) {
    next(err);
  }
};

export const getCategoryDistribution = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const distribution = await prisma.asset.groupBy({
      by: ['categoryId'],
      where: { deletedAt: null },
      _count: {
        _all: true
      }
    });

    const categories = await prisma.assetCategory.findMany();
    const result = distribution.map(d => {
      const cat = categories.find(c => c.id === d.categoryId);
      return {
        category: cat ? cat.name : 'Unknown',
        count: d._count._all
      };
    });

    sendResponse(res, 200, result);
  } catch (err) {
    next(err);
  }
};

export const getDepartmentAllocation = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const allocation = await prisma.asset.groupBy({
      by: ['departmentId'],
      where: { status: AssetStatus.ALLOCATED, deletedAt: null },
      _count: { _all: true }
    });

    const departments = await prisma.department.findMany();
    const result = allocation.map(a => {
      const dept = departments.find(d => d.id === a.departmentId);
      return {
        department: dept ? dept.name : 'Personal/Unassigned',
        count: a._count._all
      };
    });

    sendResponse(res, 200, result);
  } catch (err) {
    next(err);
  }
};

export const getActivityLogs = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const logs = await prisma.activityLog.findMany({
      include: {
        actor: {
          select: { email: true, employee: { select: { fullName: true } } }
        }
      },
      orderBy: { createdAt: 'desc' },
      take: 50
    });
    sendResponse(res, 200, logs);
  } catch (err) {
    next(err);
  }
};

export const getMyActivityLogs = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const logs = await prisma.activityLog.findMany({
      where: { actorUserId: req.user!.id },
      include: {
        actor: {
          select: { email: true, employee: { select: { fullName: true } } }
        }
      },
      orderBy: { createdAt: 'desc' },
      take: 20
    });
    sendResponse(res, 200, logs);
  } catch (err) {
    next(err);
  }
};

// ==================== NOTIFICATIONS ====================
export const getMyNotifications = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const notifications = await prisma.notification.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      take: 20
    });
    sendResponse(res, 200, notifications);
  } catch (err) {
    next(err);
  }
};

export const markNotificationRead = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;

    const notif = await prisma.notification.findFirst({
      where: { id, userId: req.user!.id }
    });
    if (!notif) return next(new NotFoundError('Notification not found'));

    const updated = await prisma.notification.update({
      where: { id },
      data: { isRead: true }
    });

    sendResponse(res, 200, updated);
  } catch (err) {
    next(err);
  }
};

export const markAllNotificationsRead = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    await prisma.notification.updateMany({
      where: { userId: req.user!.id, isRead: false },
      data: { isRead: true }
    });
    sendResponse(res, 200, { message: 'All notifications marked as read' });
  } catch (err) {
    next(err);
  }
};

// ==================== EXPORTERS ====================
export const exportAssetsCSV = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const assets = await prisma.asset.findMany({
      where: { deletedAt: null },
      include: {
        category: true,
        department: true,
        location: true
      },
      orderBy: { tag: 'asc' }
    });

    const headers = [
      'Asset Tag',
      'Name',
      'Category',
      'Department',
      'Location',
      'Status',
      'Serial Number',
      'Purchase Date',
      'Purchase Cost',
      'Warranty Expiry'
    ];

    const rows = assets.map(a => [
      a.tag,
      a.name,
      a.category.name,
      a.department ? a.department.name : '',
      a.location ? a.location.name : '',
      a.status,
      a.serialNumber || '',
      a.purchaseDate ? a.purchaseDate.toISOString().split('T')[0] : '',
      a.purchaseCost ? a.purchaseCost.toString() : '',
      a.warrantyExpiry ? a.warrantyExpiry.toISOString().split('T')[0] : ''
    ]);

    const csvContent = convertToCSV(headers, rows);

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=assets-export.csv');
    res.status(200).send(csvContent);
  } catch (err) {
    next(err);
  }
};

export const exportAuditResultsCSV = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { cycleId } = req.params;

    const cycle = await prisma.auditCycle.findUnique({
      where: { id: cycleId }
    });
    if (!cycle) return next(new NotFoundError('Audit cycle not found'));

    const results = await prisma.auditResult.findMany({
      where: { auditCycleId: cycleId },
      include: {
        asset: {
          include: { category: true }
        }
      }
    });

    const headers = [
      'Audit Cycle',
      'Asset Tag',
      'Asset Name',
      'Category',
      'Verification Status',
      'Checked At'
    ];

    const rows = results.map(r => [
      cycle.name,
      r.asset.tag,
      r.asset.name,
      r.asset.category.name,
      r.verification,
      r.checkedAt ? r.checkedAt.toISOString() : ''
    ]);

    const csvContent = convertToCSV(headers, rows);

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=audit-results-${cycle.name.replace(/\s+/g, '-')}.csv`);
    res.status(200).send(csvContent);
  } catch (err) {
    next(err);
  }
};
