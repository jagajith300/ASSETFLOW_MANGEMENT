import { prisma } from './db';
import { RoleName } from '@prisma/client';

type RolePermissionMap = Record<RoleName, string[]>;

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

  const permissions = [
    { code: 'DASHBOARD_VIEW', module: 'DASHBOARD', action: 'VIEW' },
    { code: 'ORG_VIEW', module: 'ORG', action: 'VIEW' },
    { code: 'ORG_MANAGE', module: 'ORG', action: 'MANAGE' },
    { code: 'ASSET_VIEW', module: 'ASSET', action: 'VIEW' },
    { code: 'ASSET_CREATE', module: 'ASSET', action: 'CREATE' },
    { code: 'ASSET_EDIT', module: 'ASSET', action: 'EDIT' },
    { code: 'ASSET_EXPORT', module: 'ASSET', action: 'EXPORT' },
    { code: 'ALLOCATION_CREATE', module: 'ALLOCATION', action: 'CREATE' },
    { code: 'ALLOCATION_RETURN', module: 'ALLOCATION', action: 'RETURN' },
    { code: 'TRANSFER_CREATE', module: 'TRANSFER', action: 'CREATE' },
    { code: 'TRANSFER_APPROVE', module: 'TRANSFER', action: 'APPROVE' },
    { code: 'TRANSFER_VIEW', module: 'TRANSFER', action: 'VIEW' },
    { code: 'BOOKING_VIEW', module: 'BOOKING', action: 'VIEW' },
    { code: 'BOOKING_CREATE', module: 'BOOKING', action: 'CREATE' },
    { code: 'MAINT_VIEW', module: 'MAINTENANCE', action: 'VIEW' },
    { code: 'MAINT_CREATE', module: 'MAINTENANCE', action: 'CREATE' },
    { code: 'MAINT_APPROVE', module: 'MAINTENANCE', action: 'APPROVE' },
    { code: 'AUDIT_MANAGE', module: 'AUDIT', action: 'MANAGE' },
    { code: 'AUDIT_VERIFY', module: 'AUDIT', action: 'VERIFY' },
    { code: 'REPORT_VIEW', module: 'REPORT', action: 'VIEW' },
    { code: 'USER_ROLE_PROMOTION', module: 'ADMIN', action: 'PROMPT' }
  ];

  const rolePermissionsMap: RolePermissionMap = {
    ADMIN: permissions.map((permission) => permission.code),
    ASSET_MANAGER: [
      'DASHBOARD_VIEW', 'ORG_VIEW', 'ORG_MANAGE', 'ASSET_VIEW', 'ASSET_CREATE', 'ASSET_EDIT', 'ASSET_EXPORT',
      'ALLOCATION_CREATE', 'ALLOCATION_RETURN', 'TRANSFER_CREATE', 'TRANSFER_APPROVE', 'TRANSFER_VIEW',
      'BOOKING_VIEW', 'BOOKING_CREATE', 'MAINT_VIEW', 'MAINT_CREATE', 'MAINT_APPROVE',
      'AUDIT_MANAGE', 'AUDIT_VERIFY', 'REPORT_VIEW'
    ],
    DEPARTMENT_HEAD: [
      'DASHBOARD_VIEW', 'ORG_VIEW', 'ASSET_VIEW', 'ASSET_EXPORT',
      'TRANSFER_CREATE', 'TRANSFER_APPROVE', 'TRANSFER_VIEW', 'BOOKING_VIEW', 'BOOKING_CREATE',
      'MAINT_CREATE', 'MAINT_VIEW', 'AUDIT_VERIFY', 'REPORT_VIEW'
    ],
    EMPLOYEE: [
      'DASHBOARD_VIEW', 'ORG_VIEW', 'ASSET_VIEW', 'TRANSFER_CREATE', 'BOOKING_VIEW', 'BOOKING_CREATE',
      'MAINT_CREATE', 'MAINT_VIEW'
    ]
  };

  for (const role of defaultRoles) {
    await prisma.role.upsert({
      where: { name: role.name },
      update: { description: role.description },
      create: role
    });
  }

  const permissionRows: Record<string, { id: string }> = {};
  for (const permission of permissions) {
    permissionRows[permission.code] = await prisma.permission.upsert({
      where: { code: permission.code },
      update: {
        module: permission.module,
        action: permission.action
      },
      create: permission
    });
  }

  const roleRows = await prisma.role.findMany({ where: { name: { in: Object.keys(rolePermissionsMap) as RoleName[] } } });
  const roleIdByName = new Map(roleRows.map((role) => [role.name, role.id]));

  for (const [roleName, permissionCodes] of Object.entries(rolePermissionsMap) as Array<[RoleName, string[]]>) {
    const roleId = roleIdByName.get(roleName);
    if (!roleId) {
      continue;
    }

    for (const permissionCode of permissionCodes) {
      const permissionId = permissionRows[permissionCode]?.id;
      if (!permissionId) {
        continue;
      }

      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: { roleId, permissionId }
        },
        update: {},
        create: { roleId, permissionId }
      });
    }
  }
};