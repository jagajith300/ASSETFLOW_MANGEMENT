import { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/db';
import { sendResponse } from '../utils/response';
import { getPaginationOptions, getPaginationMeta } from '../utils/pagination';
import { ConflictError, NotFoundError, BadRequestError } from '../constants/errors';
import {
  departmentCreateSchema,
  departmentUpdateSchema,
  categoryCreateSchema,
  categoryUpdateSchema,
  locationCreateSchema,
  locationUpdateSchema,
  employeeUpdateSchema,
  buildingCreateSchema,
  buildingUpdateSchema,
  floorCreateSchema,
  floorUpdateSchema,
  vendorCreateSchema,
  vendorUpdateSchema,
  systemSettingUpdateSchema
} from '../validators/org';

// ==================== DEPARTMENTS ====================
export const createDepartment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const validated = departmentCreateSchema.parse(req.body);

    const existing = await prisma.department.findUnique({
      where: { name: validated.name }
    });
    if (existing) return next(new ConflictError('Department with this name already exists'));

    if (validated.headId) {
      const head = await prisma.employee.findUnique({ where: { id: validated.headId } });
      if (!head) return next(new NotFoundError('Department head employee not found'));
    }

    const dept = await prisma.$transaction(async (tx) => {
      const d = await tx.department.create({
        data: {
          name: validated.name,
          headId: validated.headId,
          status: validated.status
        }
      });

      // If parentId is specified, build a hierarchy record (simple parent-child mapping)
      if (validated.parentId) {
        const parent = await tx.department.findUnique({ where: { id: validated.parentId } });
        if (!parent) throw new NotFoundError('Parent department not found');

        await tx.departmentHierarchy.create({
          data: {
            parentDeptId: validated.parentId,
            childDeptId: d.id
          }
        });
      }

      return d;
    });

    sendResponse(res, 201, dept);
  } catch (err) {
    next(err);
  }
};

export const listDepartments = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const depts = await prisma.department.findMany({
      where: { deletedAt: null },
      include: {
        head: true,
        children: {
          include: {
            childDept: true
          }
        },
        parents: {
          include: {
            parentDept: true
          }
        }
      }
    });

    sendResponse(res, 200, depts);
  } catch (err) {
    next(err);
  }
};

export const updateDepartment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;
    const validated = departmentUpdateSchema.parse(req.body);

    const dept = await prisma.department.findUnique({ where: { id } });
    if (!dept || dept.deletedAt) return next(new NotFoundError('Department not found'));

    if (validated.name && validated.name !== dept.name) {
      const existing = await prisma.department.findUnique({ where: { name: validated.name } });
      if (existing) return next(new ConflictError('Department with this name already exists'));
    }

    if (validated.headId) {
      const head = await prisma.employee.findUnique({ where: { id: validated.headId } });
      if (!head) return next(new NotFoundError('Department head employee not found'));
    }

    const updated = await prisma.$transaction(async (tx) => {
      const u = await tx.department.update({
        where: { id },
        data: {
          name: validated.name,
          headId: validated.headId,
          status: validated.status
        }
      });

      // Update parent hierarchy relation if specified
      if (validated.parentId !== undefined) {
        // Delete old hierarchy entries where this department is a child
        await tx.departmentHierarchy.deleteMany({
          where: { childDeptId: id }
        });

        if (validated.parentId) {
          if (validated.parentId === id) throw new BadRequestError('Department cannot be its own parent');
          await tx.departmentHierarchy.create({
            data: {
              parentDeptId: validated.parentId,
              childDeptId: id
            }
          });
        }
      }

      return u;
    });

    sendResponse(res, 200, updated);
  } catch (err) {
    next(err);
  }
};

export const deleteDepartment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;

    const dept = await prisma.department.findUnique({
      where: { id },
      include: {
        employees: { where: { deletedAt: null } },
        children: true
      }
    });

    if (!dept || dept.deletedAt) return next(new NotFoundError('Department not found'));

    // Strict constraint checks
    if (dept.employees.length > 0) {
      return next(new ConflictError('Cannot delete department because it still has assigned employees'));
    }
    if (dept.children.length > 0) {
      return next(new ConflictError('Cannot delete department because it has nested child departments'));
    }

    // Soft delete
    await prisma.department.update({
      where: { id },
      data: { deletedAt: new Date() }
    });

    sendResponse(res, 200, { message: 'Department soft deleted successfully' });
  } catch (err) {
    next(err);
  }
};

// ==================== ASSET CATEGORIES ====================
export const createCategory = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const validated = categoryCreateSchema.parse(req.body);

    const existing = await prisma.assetCategory.findUnique({
      where: { name: validated.name }
    });
    if (existing) return next(new ConflictError('Asset category already exists'));

    const cat = await prisma.$transaction(async (tx) => {
      const c = await tx.assetCategory.create({
        data: {
          name: validated.name,
          description: validated.description
        }
      });

      if (validated.customFields && validated.customFields.length > 0) {
        for (const f of validated.customFields) {
          await tx.categoryCustomField.create({
            data: {
              categoryId: c.id,
              fieldName: f.fieldName,
              fieldType: f.fieldType,
              options: f.options ?? Prisma.DbNull,
              isRequired: f.isRequired
            }
          });
        }
      }

      return c;
    });

    const fullCat = await prisma.assetCategory.findUnique({
      where: { id: cat.id },
      include: { customFields: true }
    });

    sendResponse(res, 201, fullCat);
  } catch (err) {
    next(err);
  }
};

export const listCategories = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const cats = await prisma.assetCategory.findMany({
      where: { deletedAt: null },
      include: { customFields: true }
    });
    sendResponse(res, 200, cats);
  } catch (err) {
    next(err);
  }
};

export const updateCategory = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;
    const validated = categoryUpdateSchema.parse(req.body);

    const cat = await prisma.assetCategory.findUnique({ where: { id } });
    if (!cat || cat.deletedAt) return next(new NotFoundError('Asset category not found'));

    if (validated.name && validated.name !== cat.name) {
      const existing = await prisma.assetCategory.findUnique({ where: { name: validated.name } });
      if (existing) return next(new ConflictError('Asset category already exists'));
    }

    const updated = await prisma.$transaction(async (tx) => {
      const u = await tx.assetCategory.update({
        where: { id },
        data: {
          name: validated.name,
          description: validated.description
        }
      });

      // Simple category fields syncing: recreate fields if provided
      if (validated.customFields) {
        await tx.categoryCustomField.deleteMany({ where: { categoryId: id } });
        for (const f of validated.customFields) {
          await tx.categoryCustomField.create({
            data: {
              categoryId: id,
              fieldName: f.fieldName,
              fieldType: f.fieldType,
              options: f.options ?? Prisma.DbNull,
              isRequired: f.isRequired
            }
          });
        }
      }

      return u;
    });

    const fullCat = await prisma.assetCategory.findUnique({
      where: { id: updated.id },
      include: { customFields: true }
    });

    sendResponse(res, 200, fullCat);
  } catch (err) {
    next(err);
  }
};

export const deleteCategory = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;

    const cat = await prisma.assetCategory.findUnique({
      where: { id },
      include: { assets: { where: { deletedAt: null } } }
    });

    if (!cat || cat.deletedAt) return next(new NotFoundError('Asset category not found'));

    if (cat.assets.length > 0) {
      return next(new ConflictError('Cannot delete category because active assets are still associated with it'));
    }

    await prisma.assetCategory.update({
      where: { id },
      data: { deletedAt: new Date() }
    });

    sendResponse(res, 200, { message: 'Asset category soft deleted successfully' });
  } catch (err) {
    next(err);
  }
};

// ==================== LOCATIONS ====================
export const createLocation = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const validated = locationCreateSchema.parse(req.body);

    const existing = await prisma.location.findUnique({ where: { name: validated.name } });
    if (existing) return next(new ConflictError('Location already exists'));

    const loc = await prisma.location.create({
      data: validated
    });
    sendResponse(res, 201, loc);
  } catch (err) {
    next(err);
  }
};

export const listLocations = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const locs = await prisma.location.findMany({
      where: { deletedAt: null },
      include: { building: true, floor: true }
    });
    sendResponse(res, 200, locs);
  } catch (err) {
    next(err);
  }
};

export const updateLocation = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;
    const validated = locationUpdateSchema.parse(req.body);

    const loc = await prisma.location.findUnique({ where: { id } });
    if (!loc || loc.deletedAt) return next(new NotFoundError('Location not found'));

    if (validated.name && validated.name !== loc.name) {
      const existing = await prisma.location.findUnique({ where: { name: validated.name } });
      if (existing) return next(new ConflictError('Location already exists'));
    }

    const updated = await prisma.location.update({
      where: { id },
      data: validated
    });

    sendResponse(res, 200, updated);
  } catch (err) {
    next(err);
  }
};

export const deleteLocation = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;

    const loc = await prisma.location.findUnique({
      where: { id },
      include: {
        assets: { where: { deletedAt: null } },
        resources: { where: { deletedAt: null } }
      }
    });

    if (!loc || loc.deletedAt) return next(new NotFoundError('Location not found'));

    if (loc.assets.length > 0 || loc.resources.length > 0) {
      return next(new ConflictError('Cannot delete location because active assets or resources are still associated with it'));
    }

    await prisma.location.update({
      where: { id },
      data: { deletedAt: new Date() }
    });

    sendResponse(res, 200, { message: 'Location soft deleted successfully' });
  } catch (err) {
    next(err);
  }
};

// ==================== EMPLOYEES ====================
export const listEmployees = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { skip, take, orderBy } = getPaginationOptions(req, 'fullName');

    // Simple search filter
    const search = req.query.search as string;
    const whereClause: any = {
      deletedAt: null,
      ...(search && {
        OR: [
          { fullName: { contains: search, mode: 'insensitive' } },
          { employeeCode: { contains: search, mode: 'insensitive' } },
          { designation: { contains: search, mode: 'insensitive' } }
        ]
      })
    };

    const [employees, total] = await Promise.all([
      prisma.employee.findMany({
        where: whereClause,
        include: {
          department: true,
          profile: true,
          user: {
            select: {
              email: true,
              isActive: true,
              role: {
                select: { name: true }
              }
            }
          }
        },
        skip,
        take,
        orderBy
      }),
      prisma.employee.count({ where: whereClause })
    ]);

    sendResponse(res, 200, employees, getPaginationMeta(req, total));
  } catch (err) {
    next(err);
  }
};

export const getEmployeeById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;

    const employee = await prisma.employee.findUnique({
      where: { id },
      include: {
        department: true,
        profile: true,
        user: {
          select: {
            email: true,
            isActive: true,
            role: {
              select: { name: true }
            }
          }
        }
      }
    });

    if (!employee || employee.deletedAt) {
      return next(new NotFoundError('Employee not found'));
    }

    sendResponse(res, 200, employee);
  } catch (err) {
    next(err);
  }
};

export const updateEmployeeProfile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;
    const validated = employeeUpdateSchema.parse(req.body);

    const employee = await prisma.employee.findUnique({ where: { id } });
    if (!employee || employee.deletedAt) return next(new NotFoundError('Employee not found'));

    if (validated.departmentId) {
      const dept = await prisma.department.findUnique({ where: { id: validated.departmentId } });
      if (!dept || dept.deletedAt) return next(new NotFoundError('Department not found'));
    }

    const updated = await prisma.$transaction(async (tx) => {
      const emp = await tx.employee.update({
        where: { id },
        data: {
          fullName: validated.fullName,
          designation: validated.designation,
          phone: validated.phone,
          departmentId: validated.departmentId
        }
      });

      await tx.employeeProfile.update({
        where: { employeeId: id },
        data: {
          address: validated.address,
          emergencyContact: validated.emergencyContact,
          avatarUrl: validated.avatarUrl
        }
      });

      if (typeof validated.isActive === 'boolean') {
        await tx.user.update({
          where: { id: emp.userId },
          data: { isActive: validated.isActive }
        });
      }

      return emp;
    });

    const fullEmp = await prisma.employee.findUnique({
      where: { id: updated.id },
      include: { department: true, profile: true }
    });

    sendResponse(res, 200, fullEmp);
  } catch (err) {
    next(err);
  }
};

export const deleteEmployee = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;

    const employee = await prisma.employee.findUnique({
      where: { id },
      include: {
        allocations: { where: { status: 'ACTIVE' } }
      }
    });

    if (!employee || employee.deletedAt) return next(new NotFoundError('Employee not found'));

    if (employee.allocations.length > 0) {
      return next(new ConflictError('Cannot delete employee because they currently hold active asset allocations'));
    }

    await prisma.$transaction(async (tx) => {
      // Soft delete employee
      await tx.employee.update({
        where: { id },
        data: { deletedAt: new Date() }
      });

      // Disable linked user account login
      await tx.user.update({
        where: { id: employee.userId },
        data: { isActive: false, deletedAt: new Date() }
      });
    });

    sendResponse(res, 200, { message: 'Employee soft deleted successfully' });
  } catch (err) {
    next(err);
  }
};

export const resetUserPassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;
    const { newPassword } = req.body;

    if (!newPassword || newPassword.length < 6) {
      return next(new BadRequestError('New password must be at least 6 characters'));
    }

    const employee = await prisma.employee.findUnique({
      where: { id },
      include: { user: true }
    });

    if (!employee || employee.deletedAt) {
      return next(new NotFoundError('Employee not found'));
    }

    const bcrypt = require('bcrypt');
    const passwordHash = await bcrypt.hash(newPassword, 12);
    await prisma.user.update({
      where: { id: employee.userId },
      data: { passwordHash }
    });

    if (req.user) {
      await prisma.activityLog.create({
        data: {
          actorUserId: req.user.id,
          role: req.user.roleName,
          action: 'RESET_PASSWORD',
          entity: 'Employee',
          entityId: employee.id
        }
      });
    }

    sendResponse(res, 200, { message: 'Password reset successfully' });
  } catch (err) {
    next(err);
  }
};

// ==================== BUILDINGS ====================
export const createBuilding = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const validated = buildingCreateSchema.parse(req.body);
    const existing = await prisma.building.findUnique({ where: { name: validated.name } });
    if (existing) return next(new ConflictError('Building name already exists'));
    const bldg = await prisma.building.create({ data: validated });
    sendResponse(res, 201, bldg);
  } catch (err) {
    next(err);
  }
};

export const listBuildings = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const bldgs = await prisma.building.findMany({
      where: { deletedAt: null },
      include: { floors: true }
    });
    sendResponse(res, 200, bldgs);
  } catch (err) {
    next(err);
  }
};

export const updateBuilding = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;
    const validated = buildingUpdateSchema.parse(req.body);
    const bldg = await prisma.building.findUnique({ where: { id } });
    if (!bldg || bldg.deletedAt) return next(new NotFoundError('Building not found'));
    const updated = await prisma.building.update({
      where: { id },
      data: validated
    });
    sendResponse(res, 200, updated);
  } catch (err) {
    next(err);
  }
};

export const deleteBuilding = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;
    const bldg = await prisma.building.findUnique({ where: { id } });
    if (!bldg || bldg.deletedAt) return next(new NotFoundError('Building not found'));
    await prisma.building.update({
      where: { id },
      data: { deletedAt: new Date() }
    });
    sendResponse(res, 200, { message: 'Building soft deleted successfully' });
  } catch (err) {
    next(err);
  }
};

// ==================== FLOORS ====================
export const createFloor = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const validated = floorCreateSchema.parse(req.body);
    const bldg = await prisma.building.findUnique({ where: { id: validated.buildingId } });
    if (!bldg || bldg.deletedAt) return next(new NotFoundError('Building not found'));
    const existing = await prisma.floor.findUnique({
      where: {
        buildingId_name: { buildingId: validated.buildingId, name: validated.name }
      }
    });
    if (existing) return next(new ConflictError('Floor name already exists in this building'));
    const floor = await prisma.floor.create({ data: validated });
    sendResponse(res, 201, floor);
  } catch (err) {
    next(err);
  }
};

export const listFloors = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const floors = await prisma.floor.findMany({
      where: { deletedAt: null },
      include: { building: true }
    });
    sendResponse(res, 200, floors);
  } catch (err) {
    next(err);
  }
};

export const updateFloor = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;
    const validated = floorUpdateSchema.parse(req.body);
    const floor = await prisma.floor.findUnique({ where: { id } });
    if (!floor || floor.deletedAt) return next(new NotFoundError('Floor not found'));
    const updated = await prisma.floor.update({
      where: { id },
      data: validated
    });
    sendResponse(res, 200, updated);
  } catch (err) {
    next(err);
  }
};

export const deleteFloor = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;
    const floor = await prisma.floor.findUnique({ where: { id } });
    if (!floor || floor.deletedAt) return next(new NotFoundError('Floor not found'));
    await prisma.floor.update({
      where: { id },
      data: { deletedAt: new Date() }
    });
    sendResponse(res, 200, { message: 'Floor soft deleted successfully' });
  } catch (err) {
    next(err);
  }
};

// ==================== VENDORS ====================
export const createVendor = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const validated = vendorCreateSchema.parse(req.body);
    const existing = await prisma.vendor.findUnique({ where: { name: validated.name } });
    if (existing) return next(new ConflictError('Vendor name already exists'));
    const vendor = await prisma.vendor.create({ data: validated });
    sendResponse(res, 201, vendor);
  } catch (err) {
    next(err);
  }
};

export const listVendors = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const vendors = await prisma.vendor.findMany({
      where: { deletedAt: null }
    });
    sendResponse(res, 200, vendors);
  } catch (err) {
    next(err);
  }
};

export const updateVendor = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;
    const validated = vendorUpdateSchema.parse(req.body);
    const vendor = await prisma.vendor.findUnique({ where: { id } });
    if (!vendor || vendor.deletedAt) return next(new NotFoundError('Vendor not found'));
    const updated = await prisma.vendor.update({
      where: { id },
      data: validated
    });
    sendResponse(res, 200, updated);
  } catch (err) {
    next(err);
  }
};

export const deleteVendor = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;
    const vendor = await prisma.vendor.findUnique({ where: { id } });
    if (!vendor || vendor.deletedAt) return next(new NotFoundError('Vendor not found'));
    await prisma.vendor.update({
      where: { id },
      data: { deletedAt: new Date() }
    });
    sendResponse(res, 200, { message: 'Vendor soft deleted successfully' });
  } catch (err) {
    next(err);
  }
};

// ==================== SYSTEM SETTINGS ====================
export const getSystemSettings = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const settings = await prisma.systemSetting.findMany();
    sendResponse(res, 200, settings);
  } catch (err) {
    next(err);
  }
};

export const updateSystemSetting = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const validated = systemSettingUpdateSchema.parse(req.body);
    const setting = await prisma.systemSetting.upsert({
      where: { key: validated.key },
      update: { value: validated.value },
      create: { key: validated.key, value: validated.value }
    });
    sendResponse(res, 200, setting);
  } catch (err) {
    next(err);
  }
};
