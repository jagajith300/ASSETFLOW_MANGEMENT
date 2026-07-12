import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import { Bell, Check, Trash } from 'lucide-react';
import './Header.css';

interface Notification {
  id: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

interface HeaderProps {
  title: string;
}

const Header: React.FC<HeaderProps> = ({ title }) => {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  const fetchNotifications = async () => {
    try {
      const res = await api.get('/reports/notifications');
      setNotifications(res.data.data);
    } catch (err) {
      console.error('Failed to fetch notifications', err);
    }
  };

  useEffect(() => {
    if (user) {
      fetchNotifications();
      // Poll every 30 seconds
      const interval = setInterval(fetchNotifications, 30000);
      return () => clearInterval(interval);
    }
  }, [user]);

  const unreadCount = notifications.filter(n => !n.isRead).length;

  const markAsRead = async (id: string) => {
    try {
      await api.post(`/reports/notifications/${id}/read`);
      setNotifications(prev =>
        prev.map(n => (n.id === id ? { ...n, isRead: true } : n))
      );
    } catch (err) {
      console.error('Failed to mark notification as read', err);
    }
  };

  const markAllAsRead = async () => {
    try {
      await api.post('/reports/notifications/read-all');
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
    } catch (err) {
      console.error('Failed to mark all as read', err);
    }
  };

  return (
    <>
      <header className="header glass-panel">
        <h1 className="header-title">{title}</h1>

        <div className="header-actions">
          <div className="notification-bell-container" onClick={() => setIsOpen(!isOpen)}>
            <Bell size={22} className="bell-icon" />
            {unreadCount > 0 && (
              <span className="bell-badge">{unreadCount}</span>
            )}
          </div>
        </div>
      </header>

      {/* Slide-out Notification Drawer */}
      <div className={`notification-drawer glass-panel ${isOpen ? 'open' : ''}`}>
        <div className="drawer-header">
          <h3>Notifications</h3>
          {unreadCount > 0 && (
            <button className="btn btn-secondary btn-sm" onClick={markAllAsRead}>
              <Check size={14} /> Mark all read
            </button>
          )}
        </div>

        <div className="drawer-body">
          {notifications.length === 0 ? (
            <div className="empty-notifications">
              <Bell size={40} />
              <p>All caught up!</p>
            </div>
          ) : (
            notifications.map(n => (
              <div
                key={n.id}
                className={`notification-item ${n.isRead ? 'read' : 'unread'}`}
                onClick={() => !n.isRead && markAsRead(n.id)}
              >
                <div className="notification-meta">
                  <span className="notification-indicator"></span>
                  <span className="notification-time">
                    {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <h4 className="notification-item-title">{n.title}</h4>
                <p className="notification-message">{n.message}</p>
              </div>
            ))
          )}
        </div>

        <div className="drawer-footer">
          <button className="btn btn-secondary w-100" onClick={() => setIsOpen(false)}>
            Close Drawer
          </button>
        </div>
      </div>

      {/* Overlay to close drawer */}
      {isOpen && <div className="drawer-overlay" onClick={() => setIsOpen(false)}></div>}
    </>
  );
};

export default Header;
