import { PrismaClient, RoleName, AssetStatus, AllocationStatus, TransferStatus, ApprovalDecision, ReturnCondition, MaintenanceStatus, BookingStatus, AuditCycleStatus, VerificationResult, NotificationType, DepartmentStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Clean up transactional data so seed is idempotent and safe
  await prisma.activityLog.deleteMany({});
  await prisma.notification.deleteMany({});
  await prisma.notificationPreference.deleteMany({});
  await prisma.bookingHistory.deleteMany({});
  await prisma.booking.deleteMany({});
  await prisma.resourceBlackout.deleteMany({});
  await prisma.resourceMaintenanceWindow.deleteMany({});
  await prisma.resource.deleteMany({});
  await prisma.maintenanceHistory.deleteMany({});
  await prisma.maintenanceAssignment.deleteMany({});
  await prisma.maintenanceApproval.deleteMany({});
  await prisma.maintenanceComment.deleteMany({});
  await prisma.maintenanceAttachment.deleteMany({});
  await prisma.maintenanceRequest.deleteMany({});
  await prisma.auditResult.deleteMany({});
  await prisma.discrepancyReport.deleteMany({});
  await prisma.auditAssignment.deleteMany({});
  await prisma.auditCycle.deleteMany({});
  await prisma.allocationHistory.deleteMany({});
  await prisma.returnInspection.deleteMany({});
  await prisma.return.deleteMany({});
  await prisma.assetAllocation.deleteMany({});
  await prisma.assetQRCode.deleteMany({});
  await prisma.assetPhoto.deleteMany({});
  await prisma.assetDocument.deleteMany({});
  await prisma.technician.deleteMany({});
  await prisma.employeeProfile.deleteMany({});
  await prisma.employee.deleteMany({});
  await prisma.department.deleteMany({});
  await prisma.location.deleteMany({});
  await prisma.building.deleteMany({});
  await prisma.floor.deleteMany({});
  await prisma.vendor.deleteMany({});
  await prisma.dashboardMetric.deleteMany({});
  await prisma.systemSetting.deleteMany({});

  // 1. Seed Roles
  const roles = [
    { name: RoleName.ADMIN, description: 'System Administrator with full access' },
    { name: RoleName.ASSET_MANAGER, description: 'Asset Manager who manages asset life cycles, returns, and maintenance' },
    { name: RoleName.DEPARTMENT_HEAD, description: 'Department Head managing departmental allocations and resource bookings' },
    { name: RoleName.EMPLOYEE, description: 'Standard employee who can view own assets, request transfers, and book resources' }
  ];

  const createdRoles: Record<string, any> = {};
  for (const r of roles) {
    createdRoles[r.name] = await prisma.role.upsert({
      where: { name: r.name },
      update: { description: r.description },
      create: { name: r.name, description: r.description }
    });
  }
  console.log('Seeded Roles');

  // 2. Seed Permissions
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

  const dbPermissions: Record<string, any> = {};
  for (const p of permissions) {
    dbPermissions[p.code] = await prisma.permission.upsert({
      where: { code: p.code },
      update: { module: p.module, action: p.action },
      create: { code: p.code, module: p.module, action: p.action }
    });
  }
  console.log('Seeded Permissions');

  // 3. Map Permissions to Roles (RolePermission)
  const rolePermissionsMap: Record<RoleName, string[]> = {
    ADMIN: permissions.map(p => p.code),
    ASSET_MANAGER: [
      'DASHBOARD_VIEW', 'ORG_VIEW', 'ASSET_VIEW', 'ASSET_CREATE', 'ASSET_EDIT', 'ASSET_EXPORT',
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
      'DASHBOARD_VIEW', 'ASSET_VIEW', 'TRANSFER_CREATE', 'BOOKING_VIEW', 'BOOKING_CREATE',
      'MAINT_CREATE', 'MAINT_VIEW'
    ]
  };

  for (const rName of Object.keys(rolePermissionsMap) as RoleName[]) {
    const roleId = createdRoles[rName].id;
    const codes = rolePermissionsMap[rName];

    for (const code of codes) {
      const permissionId = dbPermissions[code].id;
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: { roleId, permissionId }
        },
        update: {},
        create: { roleId, permissionId }
      });
    }
  }
  console.log('Seeded Role-Permissions Mapping');

  // 4. Hash standard passwords (cost 12)
  const passwordHash = bcrypt.hashSync('Password123!', 12);

  // 5. Seed Users & Employees
  const usersToSeed = [
    { email: 'admin@assetflow.com', name: 'System Admin', role: RoleName.ADMIN, code: 'EMP-0001', desig: 'IT Administrator' },
    { email: 'manager@assetflow.com', name: 'Asset Manager', role: RoleName.ASSET_MANAGER, code: 'EMP-0002', desig: 'Asset & Facilities Manager' },
    { email: 'head@assetflow.com', name: 'Arjun Nair', role: RoleName.DEPARTMENT_HEAD, code: 'EMP-0003', desig: 'Director of Engineering' },
    { email: 'priya@assetflow.com', name: 'Priya Shah', role: RoleName.EMPLOYEE, code: 'EMP-0004', desig: 'Software Engineer' },
    { email: 'raj@assetflow.com', name: 'Raj Patel', role: RoleName.EMPLOYEE, code: 'EMP-0005', desig: 'Frontend Engineer' },
    { email: 'sara@assetflow.com', name: 'Sara Khan', role: RoleName.EMPLOYEE, code: 'EMP-0006', desig: 'DevOps Engineer' },
    { email: 'auditor1@assetflow.com', name: 'Alok Rao', role: RoleName.DEPARTMENT_HEAD, code: 'EMP-0007', desig: 'Facilities Audit Specialist' },
    { email: 'auditor2@assetflow.com', name: 'Sana Iqbal', role: RoleName.EMPLOYEE, code: 'EMP-0008', desig: 'Operations Analyst' }
  ];

  const seededEmployees: Record<string, any> = {};
  for (const u of usersToSeed) {
    const roleId = createdRoles[u.role].id;
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: { passwordHash, roleId },
      create: {
        email: u.email,
        passwordHash,
        roleId,
        isActive: true
      }
    });

    const emp = await prisma.employee.upsert({
      where: { userId: user.id },
      update: { fullName: u.name, employeeCode: u.code, designation: u.desig },
      create: {
        userId: user.id,
        employeeCode: u.code,
        fullName: u.name,
        designation: u.desig,
        phone: '9876543210'
      }
    });

    await prisma.employeeProfile.upsert({
      where: { employeeId: emp.id },
      update: {},
      create: {
        employeeId: emp.id,
        address: '123 Enterprise Way',
        emergencyContact: 'Jane Doe (+1-555-0199)',
        joinDate: new Date('2024-01-15')
      }
    });

    seededEmployees[u.email] = emp;
  }
  console.log('Seeded Users, Employees and Profiles');

  // 6. Seed Departments
  const depts = [
    { name: 'Engineering', code: 'ENG', headEmail: 'head@assetflow.com' },
    { name: 'Facilities', code: 'FAC', headEmail: 'admin@assetflow.com' },
    { name: 'Field Ops (East)', code: 'FOE', headEmail: 'auditor1@assetflow.com' }
  ];

  const seededDepts: Record<string, any> = {};
  for (const d of depts) {
    const headId = seededEmployees[d.headEmail].id;
    const dept = await prisma.department.upsert({
      where: { name: d.name },
      update: { headId },
      create: {
        name: d.name,
        headId,
        status: DepartmentStatus.ACTIVE
      }
    });
    seededDepts[d.name] = dept;

    // Link employee to department
    await prisma.employee.update({
      where: { id: headId },
      data: { departmentId: dept.id }
    });
  }

  // Link other employees to departments
  await prisma.employee.update({
    where: { id: seededEmployees['priya@assetflow.com'].id },
    data: { departmentId: seededDepts['Engineering'].id }
  });
  await prisma.employee.update({
    where: { id: seededEmployees['raj@assetflow.com'].id },
    data: { departmentId: seededDepts['Engineering'].id }
  });
  await prisma.employee.update({
    where: { id: seededEmployees['sara@assetflow.com'].id },
    data: { departmentId: seededDepts['Engineering'].id }
  });
  await prisma.employee.update({
    where: { id: seededEmployees['manager@assetflow.com'].id },
    data: { departmentId: seededDepts['Facilities'].id }
  });
  await prisma.employee.update({
    where: { id: seededEmployees['auditor2@assetflow.com'].id },
    data: { departmentId: seededDepts['Field Ops (East)'].id }
  });

  console.log('Seeded Departments and Linked Employees');

  // 7. Seed Locations
  const mainBldg = await prisma.building.upsert({
    where: { name: 'Main Headquarters' },
    update: { address: '123 Enterprise Way' },
    create: { name: 'Main Headquarters', address: '123 Enterprise Way' }
  });
  const floor1 = await prisma.floor.upsert({
    where: { buildingId_name: { buildingId: mainBldg.id, name: 'Floor 1' } },
    update: {},
    create: { name: 'Floor 1', buildingId: mainBldg.id }
  });

  const vendor = await prisma.vendor.upsert({
    where: { name: 'TechSupply Solutions' },
    update: { contactInfo: 'sales@techsupply.com' },
    create: { name: 'TechSupply Solutions', contactInfo: 'sales@techsupply.com' }
  });

  const locations = [
    { name: 'Head Office Room 101', address: 'Floor 1, HQ Tower', buildingId: mainBldg.id, floorId: floor1.id },
    { name: 'Warehouse A', address: '45 Logistics Lane' },
    { name: 'Branch Office East', address: '60 Sunrise Blvd' }
  ];

  const seededLocations: Record<string, any> = {};
  for (const l of locations) {
    const loc = await prisma.location.upsert({
      where: { name: l.name },
      update: { address: l.address, buildingId: l.buildingId, floorId: l.floorId },
      create: { name: l.name, address: l.address, buildingId: l.buildingId, floorId: l.floorId }
    });
    seededLocations[l.name] = loc;
  }
  console.log('Seeded Locations, Buildings, Floors, and Vendors');

  // 8. Seed Asset Categories with Custom Fields
  const categories = [
    { name: 'Electronics', desc: 'Laptops, phones, tablets and peripherals', fields: [{ name: 'Warranty Period (months)', type: 'NUMBER', isRequired: true }] },
    { name: 'Furniture', desc: 'Desks, chairs, filing cabinets', fields: [] },
    { name: 'Vehicles', desc: 'Company cars and vans', fields: [{ name: 'License Plate', type: 'TEXT', isRequired: true }] },
    { name: 'Office Equipment', desc: 'Projectors, printers, photocopiers', fields: [] }
  ];

  const seededCats: Record<string, any> = {};
  for (const c of categories) {
    const cat = await prisma.assetCategory.upsert({
      where: { name: c.name },
      update: { description: c.desc },
      create: { name: c.name, description: c.desc }
    });
    seededCats[c.name] = cat;

    for (const f of c.fields) {
      await prisma.categoryCustomField.upsert({
        where: {
          categoryId_fieldName: { categoryId: cat.id, fieldName: f.name }
        },
        update: { fieldType: f.type, isRequired: f.isRequired },
        create: {
          categoryId: cat.id,
          fieldName: f.name,
          fieldType: f.type,
          isRequired: f.isRequired
        }
      });
    }
  }
  console.log('Seeded Categories and Custom Fields');

  // 9. Seed Assets
  const assetsToSeed = [
    { tag: 'AF-0001', name: 'Dell Latitude Laptop', cat: 'Electronics', status: AssetStatus.AVAILABLE, loc: 'Head Office Room 101', sNumber: 'DL-77382', cost: 1200, warrantyExp: new Date('2026-12-31') },
    { tag: 'AF-0002', name: 'MacBook Pro 16', cat: 'Electronics', status: AssetStatus.ALLOCATED, loc: 'Head Office Room 101', sNumber: 'MBP-99201', cost: 2500, warrantyExp: new Date('2027-06-30') },
    { tag: 'AF-0003', name: 'Ergonomic Mesh Chair', cat: 'Furniture', status: AssetStatus.AVAILABLE, loc: 'Head Office Room 101', sNumber: 'CH-40019', cost: 450 },
    { tag: 'AF-0004', name: 'Ford Transit Delivery Van', cat: 'Vehicles', status: AssetStatus.AVAILABLE, loc: 'Warehouse A', sNumber: 'FD-TRANSIT-1', cost: 32000 },
    { tag: 'AF-0005', name: 'Epson 4K Projector', cat: 'Office Equipment', status: AssetStatus.AVAILABLE, loc: 'Head Office Room 101', sNumber: 'EP-PROJECTOR-5', cost: 1500 },
    { tag: 'AF-0006', name: 'iPhone 15 Pro', cat: 'Electronics', status: AssetStatus.UNDER_MAINTENANCE, loc: 'Head Office Room 101', sNumber: 'AP-IPHONE15', cost: 1100 },
    { tag: 'AF-0007', name: 'Dell 32" Curved Monitor', cat: 'Electronics', status: AssetStatus.LOST, loc: 'Branch Office East', sNumber: 'DL-MONITOR-7', cost: 600 },
    { tag: 'AF-0008', name: 'LaserJet Pro Printer', cat: 'Office Equipment', status: AssetStatus.RETIRED, loc: 'Warehouse A', sNumber: 'HP-PRINTER-8', cost: 800 },
    { tag: 'AF-0009', name: 'Executive Wooden Desk', cat: 'Furniture', status: AssetStatus.DISPOSED, loc: 'Warehouse A', sNumber: 'DSK-90022', cost: 1200 }
  ];

  const seededAssets: Record<string, any> = {};
  for (const a of assetsToSeed) {
    const categoryId = seededCats[a.cat].id;
    const locationId = seededLocations[a.loc].id;
    const deptId = seededDepts['Engineering'].id; // Default dept for seed

    const asset = await prisma.asset.upsert({
      where: { tag: a.tag },
      update: { status: a.status, locationId, departmentId: deptId, vendorId: vendor.id },
      create: {
        tag: a.tag,
        name: a.name,
        categoryId,
        locationId,
        departmentId: deptId,
        status: a.status,
        serialNumber: a.sNumber,
        purchaseDate: new Date('2024-06-01'),
        purchaseCost: a.cost,
        warrantyExpiry: a.warrantyExp,
        vendorId: vendor.id,
        customFieldValues: {}
      }
    });
    seededAssets[a.tag] = asset;

    // Create QR Code record
    await prisma.assetQRCode.upsert({
      where: { assetId: asset.id },
      update: {},
      create: {
        assetId: asset.id,
        payload: `AssetFlow:${asset.id}:${asset.tag}`,
        imageUrl: `/uploads/qrcodes/${asset.tag}.png`
      }
    });
  }
  console.log('Seeded Assets and Asset QR Codes');

  // 10. Seed Allocations & Histories
  const priyaEmp = seededEmployees['priya@assetflow.com'];
  const mbpAsset = seededAssets['AF-0002'];

  const allocation = await prisma.assetAllocation.create({
    data: {
      assetId: mbpAsset.id,
      employeeId: priyaEmp.id,
      allocatedAt: new Date('2024-06-15'),
      expectedReturnAt: new Date('2026-06-15'),
      status: AllocationStatus.ACTIVE
    }
  });

  await prisma.allocationHistory.create({
    data: {
      allocationId: allocation.id,
      action: 'ALLOCATED',
      actorUserId: seededEmployees['manager@assetflow.com'].userId,
      note: 'Initial developer setup laptop allocation.'
    }
  });
  console.log('Seeded Active Allocation and History');

  // 11. Seed Technicians
  const technicians = [
    { fullName: 'Ramesh Varma', specialty: 'Electronics repairs', phone: '9988776655' },
    { fullName: 'Sanjay Kumar', specialty: 'Facilities maintenance', phone: '9988776644' }
  ];

  const seededTechs: Record<string, any> = [];
  for (const t of technicians) {
    const tech = await prisma.technician.create({
      data: {
        fullName: t.fullName,
        specialty: t.specialty,
        phone: t.phone,
        isActive: true
      }
    });
    seededTechs.push(tech);
  }
  console.log('Seeded Technicians');

  // 12. Seed Maintenance request
  const iphoneAsset = seededAssets['AF-0006'];
  const maintenance = await prisma.maintenanceRequest.create({
    data: {
      assetId: iphoneAsset.id,
      raisedByUserId: seededEmployees['priya@assetflow.com'].userId,
      issueSummary: 'Screen flickering & battery swelling',
      description: 'The phone screen flickers periodically and the back cover looks slightly bulged.',
      status: MaintenanceStatus.ASSIGNED,
      priority: 'HIGH'
    }
  });

  await prisma.maintenanceApproval.create({
    data: {
      maintenanceRequestId: maintenance.id,
      approverUserId: seededEmployees['manager@assetflow.com'].userId,
      decision: ApprovalDecision.APPROVED,
      comment: 'Approved for urgent technician diagnostics.'
    }
  });

  await prisma.maintenanceAssignment.create({
    data: {
      maintenanceRequestId: maintenance.id,
      technicianId: seededTechs[0].id,
      assignedAt: new Date()
    }
  });

  await prisma.maintenanceHistory.create({
    data: {
      maintenanceRequestId: maintenance.id,
      fromStatus: MaintenanceStatus.PENDING,
      toStatus: MaintenanceStatus.ASSIGNED,
      actorUserId: seededEmployees['manager@assetflow.com'].userId,
      note: 'Technician assigned for evaluation.'
    }
  });
  console.log('Seeded Maintenance Request, Approval and Kanban State');

  // 13. Seed Resources (for booking)
  const confRoom = await prisma.resource.create({
    data: {
      name: 'Conference Room B2',
      type: 'ROOM',
      locationId: seededLocations['Head Office Room 101'].id,
      capacity: 12,
      isActive: true,
      requiresApproval: true,
      workingHoursStart: '08:00',
      workingHoursEnd: '18:00'
    }
  });
  const companyVan = await prisma.resource.create({
    data: {
      name: 'Company Transit Van 1',
      type: 'VEHICLE',
      locationId: seededLocations['Warehouse A'].id,
      capacity: 3,
      isActive: true,
      requiresApproval: false,
      workingHoursStart: '09:00',
      workingHoursEnd: '17:00'
    }
  });
  const projector = await prisma.resource.create({
    data: {
      name: 'Epson 4K Projector 1',
      type: 'EQUIPMENT',
      locationId: seededLocations['Head Office Room 101'].id,
      capacity: 1,
      isActive: true,
      requiresApproval: false
    }
  });

  // Seed blackout and maintenance window
  await prisma.resourceBlackout.create({
    data: {
      resourceId: confRoom.id,
      startTime: new Date('2026-12-25T00:00:00Z'),
      endTime: new Date('2026-12-25T23:59:59Z'),
      reason: 'Christmas Holiday'
    }
  });

  await prisma.resourceMaintenanceWindow.create({
    data: {
      resourceId: companyVan.id,
      startTime: new Date('2026-10-10T09:00:00Z'),
      endTime: new Date('2026-10-10T17:00:00Z'),
      notes: 'Scheduled Engine Tune-up'
    }
  });
  console.log('Seeded Bookable Resources, Projector, Blackout, and Maintenance Windows');

  // 14. Seed Resource Booking
  const today = new Date();
  today.setHours(9, 0, 0, 0);
  const todayEnd = new Date(today);
  todayEnd.setHours(10, 0, 0, 0);

  const booking = await prisma.booking.create({
    data: {
      resourceId: confRoom.id,
      employeeId: seededEmployees['head@assetflow.com'].id,
      startTime: today,
      endTime: todayEnd,
      status: BookingStatus.CONFIRMED,
      purpose: 'Sprint Planning Meeting'
    }
  });

  await prisma.bookingHistory.create({
    data: {
      bookingId: booking.id,
      action: 'CREATED',
      actorUserId: seededEmployees['head@assetflow.com'].userId
    }
  });
  console.log('Seeded Resource Booking');

  // 15. Seed Audit Cycle & Assignments
  const auditCycle = await prisma.auditCycle.create({
    data: {
      name: 'Q3 audit: Engineering dept',
      departmentId: seededDepts['Engineering'].id,
      startDate: new Date('2026-07-01'),
      endDate: new Date('2026-07-15'),
      status: AuditCycleStatus.IN_PROGRESS
    }
  });

  await prisma.auditAssignment.create({
    data: {
      auditCycleId: auditCycle.id,
      employeeId: seededEmployees['manager@assetflow.com'].id
    }
  });

  // Seed Audit Results
  // Verified
  await prisma.auditResult.create({
    data: {
      auditCycleId: auditCycle.id,
      assetId: mbpAsset.id,
      expectedLocationId: seededLocations['Head Office Room 101'].id,
      verification: VerificationResult.VERIFIED,
      checkedByUserId: seededEmployees['manager@assetflow.com'].userId,
      checkedAt: new Date()
    }
  });

  // Damaged
  await prisma.auditResult.create({
    data: {
      auditCycleId: auditCycle.id,
      assetId: iphoneAsset.id,
      expectedLocationId: seededLocations['Head Office Room 101'].id,
      verification: VerificationResult.DAMAGED,
      checkedByUserId: seededEmployees['manager@assetflow.com'].userId,
      checkedAt: new Date()
    }
  });

  // Missing
  await prisma.auditResult.create({
    data: {
      auditCycleId: auditCycle.id,
      assetId: seededAssets['AF-0007'].id,
      expectedLocationId: seededLocations['Branch Office East'].id,
      verification: VerificationResult.MISSING,
      checkedByUserId: seededEmployees['manager@assetflow.com'].userId,
      checkedAt: new Date()
    }
  });
  console.log('Seeded Audit Cycle, Assignments and Results');

  // 16. Seed Dashboard Metrics Cache
  await prisma.dashboardMetric.createMany({
    data: [
      { metricKey: 'assets.available', metricValue: { count: 3 } },
      { metricKey: 'assets.allocated', metricValue: { count: 1 } },
      { metricKey: 'maintenance.today', metricValue: { count: 1 } },
      { metricKey: 'bookings.active', metricValue: { count: 1 } },
      { metricKey: 'transfers.pending', metricValue: { count: 0 } },
      { metricKey: 'returns.upcoming', metricValue: { count: 1 } }
    ]
  });

  // 17. Seed System Settings
  await prisma.systemSetting.createMany({
    data: [
      { key: 'booking.max_duration_hours', value: 8 },
      { key: 'dashboard.refresh_interval_seconds', value: 60 }
    ]
  });
  console.log('Seeded Cache Metrics and Settings');

  console.log('Database seeding completed successfully.');
}

main()
  .catch((e) => {
    console.error('Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
