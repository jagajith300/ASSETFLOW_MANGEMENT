import { Router } from 'express';
import {
  createAsset,
  listAssets,
  getAssetById,
  updateAsset,
  deleteAsset,
  uploadAssetPhoto,
  uploadAssetDocument
} from '../controllers/asset';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/rbac';
import { upload } from '../middleware/upload';

const router = Router();

// Apply global authentication to all asset routes
router.use(authenticate);

// CRUD
router.post('/', authorize('ASSET_CREATE'), createAsset);
router.get('/', authorize('ASSET_VIEW'), listAssets);
router.get('/:id', authorize('ASSET_VIEW'), getAssetById);
router.put('/:id', authorize('ASSET_EDIT'), updateAsset);
router.delete('/:id', authorize('ASSET_EDIT'), deleteAsset);

// Photo & Document uploads
router.post('/:id/photos', authorize('ASSET_EDIT'), upload.single('photo'), uploadAssetPhoto);
router.post('/:id/documents', authorize('ASSET_EDIT'), upload.single('document'), uploadAssetDocument);

export default router;
