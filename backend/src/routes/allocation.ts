import { Router } from 'express';
import {
  allocateAsset,
  returnAsset,
  requestTransfer,
  handleTransferDecision,
  listTransfers
} from '../controllers/allocation';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/rbac';

const router = Router();

// Apply global authentication to all allocation/transfer routes
router.use(authenticate);

// Direct Allocation & Return
router.post('/direct', authorize('ALLOCATION_CREATE'), allocateAsset);
router.post('/return', authorize('ALLOCATION_RETURN'), returnAsset);

// Transfer flows
router.get('/transfers', authorize('TRANSFER_APPROVE'), listTransfers);
router.post('/transfer', authorize('TRANSFER_CREATE'), requestTransfer);
router.post('/transfer/:id/decision', authorize('TRANSFER_APPROVE'), handleTransferDecision);

export default router;
