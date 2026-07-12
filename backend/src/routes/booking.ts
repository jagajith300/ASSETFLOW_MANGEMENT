import { Router } from 'express';
import {
  createResource,
  listResources,
  getResourceById,
  updateResource,
  deleteResource,
  createBooking,
  listBookings,
  getBookingById,
  cancelBooking
} from '../controllers/booking';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/rbac';

const router = Router();

// Apply global authentication to all booking routes
router.use(authenticate);

// ==================== RESOURCES ====================
router.post('/resources', authorize('ORG_MANAGE'), createResource);
router.get('/resources', authorize('BOOKING_VIEW'), listResources);
router.get('/resources/:id', authorize('BOOKING_VIEW'), getResourceById);
router.put('/resources/:id', authorize('ORG_MANAGE'), updateResource);
router.delete('/resources/:id', authorize('ORG_MANAGE'), deleteResource);

// ==================== BOOKINGS ====================
router.post('/', authorize('BOOKING_CREATE'), createBooking);
router.get('/', authorize('BOOKING_VIEW'), listBookings);
router.get('/:id', authorize('BOOKING_VIEW'), getBookingById);
router.post('/:id/cancel', authorize('BOOKING_CREATE'), cancelBooking);

export default router;
