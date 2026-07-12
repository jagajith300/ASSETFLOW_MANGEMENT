import { Router } from 'express';
import {
  createAuditCycle,
  listAuditCycles,
  getAuditCycleById,
  startAuditCycle,
  submitAuditResult,
  lockAuditCycle
} from '../controllers/audit';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/rbac';

const router = Router();

// Apply global authentication to all audit routes
router.use(authenticate);

// CRUD
router.post('/', authorize('AUDIT_MANAGE'), createAuditCycle);
router.get('/', authorize('AUDIT_VERIFY'), listAuditCycles);
router.get('/:id', authorize('AUDIT_VERIFY'), getAuditCycleById);

// Workflows
router.post('/:id/start', authorize('AUDIT_MANAGE'), startAuditCycle);
router.post('/:id/results', authorize('AUDIT_VERIFY'), submitAuditResult);
router.post('/:id/lock', authorize('AUDIT_MANAGE'), lockAuditCycle);

export default router;
