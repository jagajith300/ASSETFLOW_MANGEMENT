import { prisma } from './db';
import { RoleName } from '@prisma/client';

export const ensureBootstrapData = async (): Promise<void> => {
  const defaultRoles = [
    {
      name: RoleName.ADMIN,
      description: 'System Administrator with full access'
    },
    {
      name: RoleName.ASSET_MANAGER,
      description: 'Asset Manager who manages asset life cycles, returns, and maintenance'
    },
    {
      name: RoleName.DEPARTMENT_HEAD,
      description: 'Department Head managing departmental allocations and resource bookings'
    },
    {
      name: RoleName.EMPLOYEE,
      description: 'Standard employee who can view own assets, request transfers, and book resources'
    }
  ];

  for (const role of defaultRoles) {
    await prisma.role.upsert({
      where: { name: role.name },
      update: { description: role.description },
      create: role
    });
  }
};