import React, { useState, useEffect } from 'react';
import Header from '../components/Header';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import { User, Mail, Shield, Building, Award, MapPin, PhoneCall, Calendar, Activity, Clock } from 'lucide-react';
import './Profile.css';

interface EmployeeProfile {
  id: string;
  fullName: string;
  employeeCode: string;
  designation?: string;
  phone?: string;
  department?: {
    id: string;
    name: string;
  } | null;
  profile?: {
    address?: string;
    emergencyContact?: string;
    avatarUrl?: string;
    joinDate?: string;
  } | null;
  user: {
    email: string;
    isActive: boolean;
    lastLoginAt?: string | null;
  };
}

interface ActivityLog {
  id: string;
  action: string;
  entity: string;
  entityId: string;
  createdAt: string;
}

const Profile: React.FC = () => {
  const { user } = useAuth();
  const [profile, setProfile] = useState<EmployeeProfile | null>(null);
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchProfileAndLogs = async () => {
      if (!user || !user.employeeId) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        const [profileRes, logsRes] = await Promise.all([
          api.get(`/org/employees/${user.employeeId}`),
          api.get('/reports/my-activity-logs')
        ]);
        setProfile(profileRes.data.data);
        setActivities(logsRes.data.data || []);
      } catch (err: any) {
        console.error('Failed to load profile data', err);
        setError('Could not load profile information.');
      } finally {
        setLoading(false);
      }
    };

    fetchProfileAndLogs();
  }, [user]);

  if (loading) {
    return (
      <div className="profile-page-container">
        <Header title="My Profile" />
        <div className="dashboard-loading">
          <span className="spinner"></span>
          <p>Loading profile details...</p>
        </div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="profile-page-container">
        <Header title="My Profile" />
        <div className="glass-panel" style={{ padding: '2rem', textAlign: 'center', margin: '2rem' }}>
          <p style={{ color: 'var(--color-danger)' }}>{error || 'Profile not found.'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="profile-page-container">
      <Header title="My Profile" />
      
      <div className="profile-content-grid">
        {/* Left Column: Avatar & Basic Info */}
        <div className="profile-card-left glass-panel animate-fade-in">
          <div className="profile-avatar-section">
            <div className="profile-avatar-fallback">
              {profile.fullName.split(' ').map(n => n[0]).join('').toUpperCase()}
            </div>
            <h2>{profile.fullName}</h2>
            <p className="profile-badge-role">
              <Shield size={12} style={{ marginRight: '4px' }} />
              {user?.role.replace('_', ' ')}
            </p>
          </div>

          <div className="profile-details-list">
            <div className="profile-detail-item">
              <Mail size={16} />
              <div>
                <span>Email Address</span>
                <strong>{profile.user.email}</strong>
              </div>
            </div>
            <div className="profile-detail-item">
              <Award size={16} />
              <div>
                <span>Employee Code</span>
                <strong>{profile.employeeCode}</strong>
              </div>
            </div>
            <div className="profile-detail-item">
              <Building size={16} />
              <div>
                <span>Department</span>
                <strong>{profile.department?.name || 'Unassigned'}</strong>
              </div>
            </div>
            <div className="profile-detail-item">
              <User size={16} />
              <div>
                <span>Designation</span>
                <strong>{profile.designation || 'Staff'}</strong>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Contact & Security details + Activity Logs */}
        <div className="profile-card-right-container">
          {/* Section 1: Employment Details */}
          <div className="profile-card-right glass-panel animate-fade-in">
            <h3>Employment & Contact Details</h3>
            <div className="profile-info-grid">
              <div className="info-grid-item">
                <PhoneCall size={16} />
                <div>
                  <span>Phone Number</span>
                  <strong>{profile.phone || 'Not specified'}</strong>
                </div>
              </div>
              <div className="info-grid-item">
                <MapPin size={16} />
                <div>
                  <span>Work Address</span>
                  <strong>{profile.profile?.address || 'Not specified'}</strong>
                </div>
              </div>
              <div className="info-grid-item">
                <PhoneCall size={16} />
                <div>
                  <span>Emergency Contact</span>
                  <strong>{profile.profile?.emergencyContact || 'Not specified'}</strong>
                </div>
              </div>
              <div className="info-grid-item">
                <Calendar size={16} />
                <div>
                  <span>Joining Date</span>
                  <strong>
                    {profile.profile?.joinDate 
                      ? new Date(profile.profile.joinDate).toLocaleDateString() 
                      : 'Not specified'}
                  </strong>
                </div>
              </div>
              <div className="info-grid-item">
                <Clock size={16} />
                <div>
                  <span>Last Login Session</span>
                  <strong>
                    {profile.user.lastLoginAt 
                      ? new Date(profile.user.lastLoginAt).toLocaleString() 
                      : 'First session / Unknown'}
                  </strong>
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Personal Activity Logs */}
          <div className="profile-card-right glass-panel animate-fade-in" style={{ marginTop: '2rem' }}>
            <div className="section-header-row" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem' }}>
              <Activity size={18} className="text-gradient" />
              <h3 style={{ margin: 0 }}>My Recent Activity Logs</h3>
            </div>
            
            {activities.length === 0 ? (
              <p className="no-activities-text">No recent activity logged for your account.</p>
            ) : (
              <div className="profile-activity-list">
                {activities.map((log) => (
                  <div key={log.id} className="profile-activity-item">
                    <span className="log-action-badge">{log.action}</span>
                    <div className="log-action-detail">
                      <p>Performed action on <strong>{log.entity}</strong> (ID: {log.entityId.substring(0, 8)})</p>
                      <span className="log-timestamp">{new Date(log.createdAt).toLocaleString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;
