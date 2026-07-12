import { Router } from 'express';
import {
  getDashboardStats,
  getCategoryDistribution,
  getDepartmentAllocation,
  getActivityLogs,
  getMyActivityLogs,
  getMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  exportAssetsCSV,
  exportAuditResultsCSV
} from '../controllers/report';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/rbac';

const router = Router();

// Apply global authentication to all report, stats, and notification routes
router.use(authenticate);

// ==================== DASHBOARD & STATS ====================
router.get('/stats', authorize('DASHBOARD_VIEW'), getDashboardStats);
router.get('/charts/category-distribution', authorize('DASHBOARD_VIEW'), getCategoryDistribution);
router.get('/charts/department-allocation', authorize('DASHBOARD_VIEW'), getDepartmentAllocation);
router.get('/activity-logs', authorize('REPORT_VIEW'), getActivityLogs);
router.get('/my-activity-logs', getMyActivityLogs);

// ==================== NOTIFICATIONS ====================
router.get('/notifications', getMyNotifications);
router.post('/notifications/:id/read', markNotificationRead);
router.post('/notifications/read-all', markAllNotificationsRead);

// ==================== EXPORTERS ====================
router.get('/export/assets', authorize('ASSET_EXPORT'), exportAssetsCSV);
router.get('/export/audit-results/:cycleId', authorize('REPORT_VIEW'), exportAuditResultsCSV);

export default router;
