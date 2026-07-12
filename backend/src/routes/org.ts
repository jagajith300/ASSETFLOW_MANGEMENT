import { Router } from 'express';
import {
  createDepartment,
  listDepartments,
  updateDepartment,
  deleteDepartment,
  createCategory,
  listCategories,
  updateCategory,
  deleteCategory,
  createLocation,
  listLocations,
  updateLocation,
  deleteLocation,
  listEmployees,
  getEmployeeById,
  updateEmployeeProfile,
  deleteEmployee
} from '../controllers/org';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/rbac';

const router = Router();

// Apply global authentication to all organization setup routes
router.use(authenticate);

// ==================== DEPARTMENTS ====================
router.post('/departments', authorize('ORG_MANAGE'), createDepartment);
router.get('/departments', authorize('ORG_VIEW'), listDepartments);
router.put('/departments/:id', authorize('ORG_MANAGE'), updateDepartment);
router.delete('/departments/:id', authorize('ORG_MANAGE'), deleteDepartment);

// ==================== ASSET CATEGORIES ====================
router.post('/categories', authorize('ORG_MANAGE'), createCategory);
router.get('/categories', authorize('ORG_VIEW'), listCategories);
router.put('/categories/:id', authorize('ORG_MANAGE'), updateCategory);
router.delete('/categories/:id', authorize('ORG_MANAGE'), deleteCategory);

// ==================== LOCATIONS ====================
router.post('/locations', authorize('ORG_MANAGE'), createLocation);
router.get('/locations', authorize('ORG_VIEW'), listLocations);
router.put('/locations/:id', authorize('ORG_MANAGE'), updateLocation);
router.delete('/locations/:id', authorize('ORG_MANAGE'), deleteLocation);

// ==================== EMPLOYEES ====================
router.get('/employees', authorize('ORG_VIEW'), listEmployees);
router.get('/employees/:id', authorize('ORG_VIEW'), getEmployeeById);
router.put('/employees/:id', authorize('ORG_MANAGE'), updateEmployeeProfile);
router.delete('/employees/:id', authorize('ORG_MANAGE'), deleteEmployee);

export default router;
