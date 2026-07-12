import React, { createContext, useState, useEffect, useContext } from 'react';
import api from '../utils/api';

interface User {
  id: string;
  email: string;
  role: string;
  employeeId?: string;
  fullName?: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (payload: any) => Promise<void>;
  logout: () => void;
  hasPermission: (permission: string) => boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

const decodeToken = (token: string): any => {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      window
        .atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
};

// Map roles to permission sets (exact replica of backend database permission records)
const ROLE_PERMISSIONS: Record<string, string[]> = {
  ADMIN: [
    'ORG_VIEW', 'ORG_MANAGE', 'USER_ROLE_PROMOTION',
    'ASSET_VIEW', 'ASSET_CREATE', 'ASSET_EDIT', 'ASSET_EXPORT',
    'ALLOCATION_CREATE', 'ALLOCATION_RETURN', 'TRANSFER_CREATE', 'TRANSFER_APPROVE',
    'BOOKING_CREATE', 'BOOKING_VIEW', 'MAINT_CREATE', 'MAINT_APPROVE', 'MAINT_VIEW',
    'AUDIT_MANAGE', 'AUDIT_VERIFY', 'REPORT_VIEW', 'DASHBOARD_VIEW'
  ],
  ASSET_MANAGER: [
    'ORG_VIEW', 'ORG_MANAGE',
    'ASSET_VIEW', 'ASSET_CREATE', 'ASSET_EDIT', 'ASSET_EXPORT',
    'ALLOCATION_CREATE', 'ALLOCATION_RETURN', 'TRANSFER_CREATE', 'TRANSFER_APPROVE',
    'BOOKING_CREATE', 'BOOKING_VIEW', 'MAINT_CREATE', 'MAINT_APPROVE', 'MAINT_VIEW',
    'AUDIT_MANAGE', 'AUDIT_VERIFY', 'REPORT_VIEW', 'DASHBOARD_VIEW'
  ],
  DEPARTMENT_HEAD: [
    'ORG_VIEW',
    'ASSET_VIEW',
    'TRANSFER_CREATE', 'TRANSFER_APPROVE',
    'BOOKING_CREATE', 'BOOKING_VIEW', 'MAINT_CREATE', 'MAINT_VIEW',
    'AUDIT_VERIFY', 'REPORT_VIEW', 'DASHBOARD_VIEW'
  ],
  EMPLOYEE: [
    'ORG_VIEW',
    'ASSET_VIEW',
    'TRANSFER_CREATE',
    'BOOKING_CREATE', 'BOOKING_VIEW', 'MAINT_CREATE', 'MAINT_VIEW',
    'DASHBOARD_VIEW'
  ]
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const initAuth = () => {
    const token = localStorage.getItem('accessToken');
    if (token) {
      const decoded = decodeToken(token);
      if (decoded && decoded.exp * 1000 > Date.now()) {
        setUser({
          id: decoded.id,
          email: decoded.email,
          role: decoded.roleName,
          employeeId: decoded.employeeId
        });
      } else {
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        setUser(null);
      }
    } else {
      setUser(null);
    }
    setLoading(false);
  };

  useEffect(() => {
    initAuth();

    // Listen to global logout events from axios interceptor
    const handleGlobalLogout = () => {
      logout();
    };

    window.addEventListener('auth_logout', handleGlobalLogout);
    return () => {
      window.removeEventListener('auth_logout', handleGlobalLogout);
    };
  }, []);

  const login = async (email: string, password: string) => {
    setLoading(true);
    try {
      const res = await api.post('/auth/login', { email, password });
      const { accessToken, refreshToken, user: userData } = res.data.data;

      localStorage.setItem('accessToken', accessToken);
      localStorage.setItem('refreshToken', refreshToken);

      const decoded = decodeToken(accessToken);
      setUser({
        id: decoded.id,
        email: decoded.email,
        role: decoded.roleName,
        employeeId: decoded.employeeId
      });
    } catch (err: any) {
      setUser(null);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const signup = async (payload: any) => {
    setLoading(true);
    try {
      const res = await api.post('/auth/signup', payload);
      const { accessToken, refreshToken, user: userData } = res.data.data;

      localStorage.setItem('accessToken', accessToken);
      localStorage.setItem('refreshToken', refreshToken);

      const decoded = decodeToken(accessToken);
      setUser({
        id: decoded.id,
        email: decoded.email,
        role: decoded.roleName,
        employeeId: decoded.employeeId
      });
    } catch (err: any) {
      setUser(null);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    const refreshToken = localStorage.getItem('refreshToken');
    if (refreshToken) {
      // fire and forget logout
      api.post('/auth/logout', { refreshToken }).catch(() => {});
    }
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    setUser(null);
  };

  const hasPermission = (permission: string): boolean => {
    if (!user) return false;
    const perms = ROLE_PERMISSIONS[user.role] || [];
    return perms.includes(permission);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, signup, logout, hasPermission }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
