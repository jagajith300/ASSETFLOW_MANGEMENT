import { Router } from 'express';
import authRouter from './auth';
import orgRouter from './org';
import assetRouter from './asset';
import allocationRouter from './allocation';
import bookingRouter from './booking';
import maintenanceRouter from './maintenance';
import auditRouter from './audit';
import reportRouter from './report';

const router = Router();

// Placeholder for health check
router.get('/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date() });
});

router.use('/auth', authRouter);
router.use('/org', orgRouter);
router.use('/assets', assetRouter);
router.use('/allocations', allocationRouter);
router.use('/bookings', bookingRouter);
router.use('/maintenance', maintenanceRouter);
router.use('/audits', auditRouter);
router.use('/reports', reportRouter);









export default router;
