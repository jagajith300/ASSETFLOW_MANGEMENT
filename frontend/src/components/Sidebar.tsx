import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard,
  Box,
  Calendar,
  Wrench,
  CheckSquare,
  BarChart3,
  LogOut,
  Building2,
  User
} from 'lucide-react';
import './Sidebar.css';

const Sidebar: React.FC = () => {
  const { user, logout, hasPermission } = useAuth();

  if (!user) return null;

  const menuItems = [
    {
      name: 'Dashboard',
      path: '/dashboard',
      icon: <LayoutDashboard size={20} />,
      permission: 'DASHBOARD_VIEW'
    },
    {
      name: 'Assets',
      path: '/assets',
      icon: <Box size={20} />,
      permission: 'ASSET_VIEW'
    },
    {
      name: 'Bookings',
      path: '/bookings',
      icon: <Calendar size={20} />,
      permission: 'BOOKING_VIEW'
    },
    {
      name: 'Maintenance',
      path: '/maintenance',
      icon: <Wrench size={20} />,
      permission: 'MAINT_VIEW'
    },
    {
      name: 'Audits',
      path: '/audits',
      icon: <CheckSquare size={20} />,
      permission: 'AUDIT_VERIFY'
    },
    {
      name: 'Organization',
      path: '/org',
      icon: <Building2 size={20} />,
      permission: 'ORG_VIEW'
    },
    {
      name: 'Reports',
      path: '/reports',
      icon: <BarChart3 size={20} />,
      permission: 'REPORT_VIEW'
    },
    {
      name: 'Profile',
      path: '/profile',
      icon: <User size={20} />,
      permission: 'DASHBOARD_VIEW'
    }
  ];

  const filteredItems = menuItems.filter(item => hasPermission(item.permission));

  return (
    <aside className="sidebar glass-panel">
      <div className="sidebar-brand">
        <div className="brand-logo">AF</div>
        <span className="brand-name title-gradient">AssetFlow</span>
      </div>

      <div className="sidebar-profile">
        <div className="profile-avatar">
          {user.email.substring(0, 2).toUpperCase()}
        </div>
        <div className="profile-info">
          <p className="profile-name">
            {user.email.split('@')[0].charAt(0).toUpperCase() + user.email.split('@')[0].slice(1)}
          </p>
          <span className="profile-role">
            {user.role.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ')}
          </span>
        </div>
      </div>

      <nav className="sidebar-nav">
        {filteredItems.map(item => (
          <NavLink
            key={item.name}
            to={item.path}
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            {item.icon}
            <span>{item.name}</span>
          </NavLink>
        ))}
      </nav>

      <button className="sidebar-logout btn btn-secondary" onClick={logout}>
        <LogOut size={18} />
        <span>Logout</span>
      </button>
    </aside>
  );
};

export default Sidebar;
