import { RoleName } from '@prisma/client';

export interface UserPayload {
  id: string;
  email: string;
  roleId: string;
  roleName: RoleName;
  employeeId?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: UserPayload;
    }
  }
}
