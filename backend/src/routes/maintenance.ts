import { Router } from 'express';
import {
  createTechnician,
  listTechnicians,
  createMaintenanceRequest,
  listMaintenanceRequests,
  getMaintenanceRequestById,
  handleMaintenanceApproval,
  assignTechnician,
  updateMaintenanceStatus,
  addMaintenanceComment,
  addMaintenanceAttachment
} from '../controllers/maintenance';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/rbac';

const router = Router();

// Apply global authentication to all maintenance routes
router.use(authenticate);

// Technicians CRUD
router.post('/technicians', authorize('ORG_MANAGE'), createTechnician);
router.get('/technicians', authorize('MAINT_VIEW'), listTechnicians);

// Maintenance Requests CRUD & Kanban workflows
router.post('/', authorize('MAINT_CREATE'), createMaintenanceRequest);
router.get('/', authorize('MAINT_VIEW'), listMaintenanceRequests);
router.get('/:id', authorize('MAINT_VIEW'), getMaintenanceRequestById);
router.post('/:id/approve', authorize('MAINT_APPROVE'), handleMaintenanceApproval);
router.post('/:id/assign', authorize('MAINT_APPROVE'), assignTechnician);
router.put('/:id/status', authorize('MAINT_APPROVE'), updateMaintenanceStatus);
router.post('/:id/comments', authorize('MAINT_VIEW'), addMaintenanceComment);
router.post('/:id/attachments', authorize('MAINT_VIEW'), addMaintenanceAttachment);

export default router;
