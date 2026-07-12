import { Request, Response, NextFunction } from 'express';
import { prisma } from '../config/db';
import { sendResponse } from '../utils/response';
import { getPaginationOptions, getPaginationMeta } from '../utils/pagination';
import { BadRequestError, NotFoundError, ConflictError } from '../constants/errors';
import { assetCreateSchema, assetUpdateSchema } from '../validators/asset';
import { generateQRCodeFile } from '../utils/qrcode';
import { AssetStatus } from '@prisma/client';

// Dynamic Custom Fields Validation Helper
const validateCustomFields = async (categoryId: string, customFieldValues: any) => {
  const fields = await prisma.categoryCustomField.findMany({
    where: { categoryId }
  });

  const errors: Record<string, string> = {};

  for (const f of fields) {
    const val = customFieldValues[f.fieldName];

    if (f.isRequired && (val === undefined || val === null || val === '')) {
      errors[f.fieldName] = `Field '${f.fieldName}' is required.`;
      continue;
    }

    if (val !== undefined && val !== null && val !== '') {
      if (f.fieldType === 'NUMBER') {
        const num = Number(val);
        if (isNaN(num)) {
          errors[f.fieldName] = `Field '${f.fieldName}' must be a number.`;
        }
      } else if (f.fieldType === 'DATE') {
        const d = new Date(val);
        if (isNaN(d.getTime())) {
          errors[f.fieldName] = `Field '${f.fieldName}' must be a valid date.`;
        }
      } else if (f.fieldType === 'BOOLEAN') {
        if (typeof val !== 'boolean' && val !== 'true' && val !== 'false') {
          errors[f.fieldName] = `Field '${f.fieldName}' must be a boolean.`;
        }
      } else if (f.fieldType === 'SELECT') {
        let opts: string[] = [];
        try {
          opts = typeof f.options === 'string' ? JSON.parse(f.options) : (f.options as string[]) || [];
        } catch {
          opts = (f.options as any) || [];
        }
        if (!opts.includes(val)) {
          errors[f.fieldName] = `Field '${f.fieldName}' must be one of: ${opts.join(', ')}.`;
        }
      }
    }
  }

  if (Object.keys(errors).length > 0) {
    throw new BadRequestError('Custom fields validation failed', errors);
  }
};

export const createAsset = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const validated = assetCreateSchema.parse(req.body);

    // 1. Check if category exists
    const category = await prisma.assetCategory.findUnique({
      where: { id: validated.categoryId }
    });
    if (!category || category.deletedAt) {
      return next(new NotFoundError('Asset category not found'));
    }

    // 2. Validate custom fields dynamically
    await validateCustomFields(validated.categoryId, validated.customFieldValues);

    // 3. Check for unique tag
    const existingTag = await prisma.asset.findUnique({
      where: { tag: validated.tag }
    });
    if (existingTag) {
      return next(new ConflictError('An asset with this tag already exists'));
    }

    // 4. Check for unique serial number if provided
    if (validated.serialNumber) {
      const existingSerial = await prisma.asset.findUnique({
        where: { serialNumber: validated.serialNumber }
      });
      if (existingSerial) {
        return next(new ConflictError('An asset with this serial number already exists'));
      }
    }

    // 5. Create Asset in database
    const asset = await prisma.$transaction(async (tx) => {
      const a = await tx.asset.create({
        data: {
          tag: validated.tag,
          name: validated.name,
          categoryId: validated.categoryId,
          departmentId: validated.departmentId,
          locationId: validated.locationId,
          serialNumber: validated.serialNumber,
          purchaseDate: validated.purchaseDate ? new Date(validated.purchaseDate) : null,
          purchaseCost: validated.purchaseCost,
          warrantyExpiry: validated.warrantyExpiry ? new Date(validated.warrantyExpiry) : null,
          customFieldValues: validated.customFieldValues,
          vendorId: validated.vendorId
        }
      });

      // Generate and save QR Code
      const qrCodeUrl = await generateQRCodeFile(a.id, a.tag);
      await tx.assetQRCode.create({
        data: {
          assetId: a.id,
          payload: `AssetFlow:${a.id}:${a.tag}`,
          imageUrl: qrCodeUrl
        }
      });

      return a;
    });

    const fullAsset = await prisma.asset.findUnique({
      where: { id: asset.id },
      include: { qrCode: true, category: true }
    });

    await prisma.activityLog.create({
      data: {
        actorUserId: req.user!.id,
        role: req.user!.roleName,
        action: 'CREATE',
        entity: 'Asset',
        entityId: asset.id
      }
    });

    sendResponse(res, 201, fullAsset);
  } catch (err) {
    next(err);
  }
};

export const listAssets = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { skip, take, orderBy } = getPaginationOptions(req, 'tag');

    // Filtering options
    const categoryId = req.query.categoryId as string;
    const departmentId = req.query.departmentId as string;
    const locationId = req.query.locationId as string;
    const status = req.query.status as AssetStatus;
    const search = req.query.search as string;

    const whereClause: any = {
      deletedAt: null,
      ...(categoryId && { categoryId }),
      ...(departmentId && { departmentId }),
      ...(locationId && { locationId }),
      ...(status && { status }),
      ...(search && {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { tag: { contains: search, mode: 'insensitive' } },
          { serialNumber: { contains: search, mode: 'insensitive' } }
        ]
      })
    };

    const [assets, total] = await Promise.all([
      prisma.asset.findMany({
        where: whereClause,
        include: {
          category: true,
          department: true,
          location: true,
          qrCode: true,
          photos: true
        },
        skip,
        take,
        orderBy
      }),
      prisma.asset.count({ where: whereClause })
    ]);

    sendResponse(res, 200, assets, getPaginationMeta(req, total));
  } catch (err) {
    next(err);
  }
};

export const getAssetById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;

    const asset = await prisma.asset.findUnique({
      where: { id },
      include: {
        category: true,
        department: true,
        location: {
          include: { building: true, floor: true }
        },
        qrCode: true,
        photos: true,
        documents: true,
        vendor: true,
        allocations: {
          include: { employee: true },
          orderBy: { allocatedAt: 'desc' }
        },
        transferRequests: {
          include: { fromEmployee: true, toEmployee: true },
          orderBy: { createdAt: 'desc' }
        },
        maintenanceRequests: {
          orderBy: { createdAt: 'desc' }
        },
        auditResults: {
          include: { auditCycle: true },
          orderBy: { checkedAt: 'desc' }
        }
      }
    });

    if (!asset || asset.deletedAt) {
      return next(new NotFoundError('Asset not found'));
    }

    sendResponse(res, 200, asset);
  } catch (err) {
    next(err);
  }
};

export const updateAsset = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;
    const validated = assetUpdateSchema.parse(req.body);

    const asset = await prisma.asset.findUnique({ where: { id } });
    if (!asset || asset.deletedAt) return next(new NotFoundError('Asset not found'));

    // Validate custom fields if they are updated
    if (validated.customFieldValues) {
      await validateCustomFields(asset.categoryId, validated.customFieldValues);
    }

    if (validated.serialNumber && validated.serialNumber !== asset.serialNumber) {
      const existingSerial = await prisma.asset.findUnique({ where: { serialNumber: validated.serialNumber } });
      if (existingSerial) return next(new ConflictError('An asset with this serial number already exists'));
    }

    const updated = await prisma.asset.update({
      where: { id },
      data: {
        name: validated.name,
        departmentId: validated.departmentId,
        locationId: validated.locationId,
        status: validated.status,
        serialNumber: validated.serialNumber,
        purchaseDate: validated.purchaseDate ? new Date(validated.purchaseDate) : undefined,
        purchaseCost: validated.purchaseCost,
        warrantyExpiry: validated.warrantyExpiry ? new Date(validated.warrantyExpiry) : undefined,
        customFieldValues: validated.customFieldValues,
        vendorId: validated.vendorId
      },
      include: { category: true, location: true, department: true }
    });

    await prisma.activityLog.create({
      data: {
        actorUserId: req.user!.id,
        role: req.user!.roleName,
        action: 'UPDATE',
        entity: 'Asset',
        entityId: id
      }
    });

    sendResponse(res, 200, updated);
  } catch (err) {
    next(err);
  }
};

export const deleteAsset = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;

    const asset = await prisma.asset.findUnique({
      where: { id },
      include: {
        allocations: { where: { status: 'ACTIVE' } },
        maintenanceRequests: {
          where: {
            status: { in: ['PENDING', 'APPROVED', 'ASSIGNED', 'IN_PROGRESS'] }
          }
        }
      }
    });

    if (!asset || asset.deletedAt) return next(new NotFoundError('Asset not found'));

    // Block deletion if allocated or under active maintenance
    if (asset.allocations.length > 0) {
      return next(new ConflictError('Cannot delete asset because it is currently allocated to an employee'));
    }
    if (asset.maintenanceRequests.length > 0) {
      return next(new ConflictError('Cannot delete asset because it is currently undergoing active maintenance'));
    }

    await prisma.asset.update({
      where: { id },
      data: {
        status: AssetStatus.RETIRED,
        deletedAt: new Date()
      }
    });

    await prisma.activityLog.create({
      data: {
        actorUserId: req.user!.id,
        role: req.user!.roleName,
        action: 'DELETE',
        entity: 'Asset',
        entityId: id
      }
    });

    sendResponse(res, 200, { message: 'Asset successfully retired and soft deleted' });
  } catch (err) {
    next(err);
  }
};

export const uploadAssetPhoto = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;
    if (!req.file) return next(new BadRequestError('No image file provided'));

    const asset = await prisma.asset.findUnique({ where: { id } });
    if (!asset || asset.deletedAt) return next(new NotFoundError('Asset not found'));

    const photoUrl = `/uploads/photos/${req.file.filename}`;
    
    // Set as primary if no primary photo exists
    const primaryExists = await prisma.assetPhoto.findFirst({
      where: { assetId: id, isPrimary: true }
    });

    const photo = await prisma.assetPhoto.create({
      data: {
        assetId: id,
        url: photoUrl,
        isPrimary: !primaryExists
      }
    });

    sendResponse(res, 201, photo);
  } catch (err) {
    next(err);
  }
};

export const uploadAssetDocument = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;
    const docType = req.body.docType || 'OTHER'; // INVOICE | WARRANTY | MANUAL | OTHER
    if (!req.file) return next(new BadRequestError('No document file provided'));

    const asset = await prisma.asset.findUnique({ where: { id } });
    if (!asset || asset.deletedAt) return next(new NotFoundError('Asset not found'));

    const docUrl = `/uploads/documents/${req.file.filename}`;

    const doc = await prisma.assetDocument.create({
      data: {
        assetId: id,
        fileName: req.file.originalname,
        url: docUrl,
        docType
      }
    });

    sendResponse(res, 201, doc);
  } catch (err) {
    next(err);
  }
};
