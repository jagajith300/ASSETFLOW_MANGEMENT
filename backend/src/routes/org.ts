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
  deleteEmployee,
  resetUserPassword,
  createBuilding,
  listBuildings,
  updateBuilding,
  deleteBuilding,
  createFloor,
  listFloors,
  updateFloor,
  deleteFloor,
  createVendor,
  listVendors,
  updateVendor,
  deleteVendor,
  getSystemSettings,
  updateSystemSetting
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
router.post('/employees/:id/reset-password', authorize('ORG_MANAGE'), resetUserPassword);

// ==================== BUILDINGS ====================
router.post('/buildings', authorize('ORG_MANAGE'), createBuilding);
router.get('/buildings', authorize('ORG_VIEW'), listBuildings);
router.put('/buildings/:id', authorize('ORG_MANAGE'), updateBuilding);
router.delete('/buildings/:id', authorize('ORG_MANAGE'), deleteBuilding);

// ==================== FLOORS ====================
router.post('/floors', authorize('ORG_MANAGE'), createFloor);
router.get('/floors', authorize('ORG_VIEW'), listFloors);
router.put('/floors/:id', authorize('ORG_MANAGE'), updateFloor);
router.delete('/floors/:id', authorize('ORG_MANAGE'), deleteFloor);

// ==================== VENDORS ====================
router.post('/vendors', authorize('ORG_MANAGE'), createVendor);
router.get('/vendors', authorize('ORG_VIEW'), listVendors);
router.put('/vendors/:id', authorize('ORG_MANAGE'), updateVendor);
router.delete('/vendors/:id', authorize('ORG_MANAGE'), deleteVendor);

// ==================== SYSTEM SETTINGS ====================
router.get('/settings', authorize('ORG_VIEW'), getSystemSettings);
router.put('/settings', authorize('ORG_MANAGE'), updateSystemSetting);

export default router;
