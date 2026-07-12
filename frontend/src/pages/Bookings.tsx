import React, { useState, useEffect } from 'react';
import Header from '../components/Header';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import {
  Calendar,
  Clock,
  MapPin,
  Users,
  Plus,
  AlertCircle,
  X,
  CheckCircle,
  HelpCircle
} from 'lucide-react';
import './Bookings.css';

interface Resource {
  id: string;
  name: string;
  type: string;
  capacity?: number;
  location?: { name: string };
  isActive: boolean;
}

interface Booking {
  id: string;
  startTime: string;
  endTime: string;
  purpose: string;
  status: string;
  resource: { name: string; type: string };
  employee: { fullName: string };
}

const Bookings: React.FC = () => {
  const { user, hasPermission } = useAuth();

  const [resources, setResources] = useState<Resource[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [activeTab, setActiveTab] = useState<'ROOM' | 'VEHICLE' | 'EQUIPMENT'>('ROOM');

  // Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    resourceId: '',
    startTime: '',
    endTime: '',
    purpose: ''
  });

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const fetchData = async () => {
    try {
      const [resRes, bookRes] = await Promise.all([
        api.get('/bookings/resources'),
        api.get('/bookings')
      ]);
      setResources(resRes.data.data);
      setBookings(bookRes.data.data);
    } catch (err) {
      console.error('Failed to load booking data', err);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    const payload = {
      ...formData,
      startTime: new Date(formData.startTime).toISOString(),
      endTime: new Date(formData.endTime).toISOString()
    };

    try {
      await api.post('/bookings', payload);
      setSuccess('Booking reserved successfully!');
      setFormData({ resourceId: '', startTime: '', endTime: '', purpose: '' });
      setTimeout(() => {
        setIsModalOpen(false);
        setSuccess('');
      }, 1500);
      fetchData();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to create booking. Please resolve conflicts.');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async (id: string) => {
    if (!window.confirm('Are you sure you want to cancel this booking?')) return;
    try {
      await api.post(`/bookings/${id}/cancel`);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to cancel booking');
    }
  };

  const filteredResources = resources.filter(r => r.type === activeTab && r.isActive);

  return (
    <div className="main-content">
      <Header title="Resource Bookings" />

      {/* Booking Tabs & Trigger */}
      <div className="bookings-toolbar glass-panel">
        <div className="tab-buttons">
          <button
            className={`tab-btn ${activeTab === 'ROOM' ? 'active' : ''}`}
            onClick={() => setActiveTab('ROOM')}
          >
            Meeting Rooms
          </button>
          <button
            className={`tab-btn ${activeTab === 'VEHICLE' ? 'active' : ''}`}
            onClick={() => setActiveTab('VEHICLE')}
          >
            Company Vehicles
          </button>
          <button
            className={`tab-btn ${activeTab === 'EQUIPMENT' ? 'active' : ''}`}
            onClick={() => setActiveTab('EQUIPMENT')}
          >
            Shared Hardware
          </button>
        </div>

        {hasPermission('BOOKING_CREATE') && (
          <button className="btn btn-primary" onClick={() => setIsModalOpen(true)}>
            <Plus size={16} /> New Booking
          </button>
        )}
      </div>

      <div className="bookings-layout">
        {/* Resource Catalog Grid */}
        <div className="resource-catalog">
          <h2>Available {activeTab.replace('_', ' ')}s</h2>
          <div className="resource-grid">
            {filteredResources.length === 0 ? (
              <div className="empty-catalog glass-panel">No shared resources found.</div>
            ) : (
              filteredResources.map(r => (
                <div key={r.id} className="glass-panel resource-card">
                  <div className="resource-card-body">
                    <h3>{r.name}</h3>
                    {r.location && <p><MapPin size={12} /> {r.location.name}</p>}
                    {r.capacity && <p><Users size={12} /> Seats {r.capacity}</p>}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Current Active Bookings List */}
        <div className="bookings-list-section">
          <h2>Active Reservations</h2>
          <div className="bookings-timeline">
            {bookings.length === 0 ? (
              <div className="empty-timeline glass-panel">No active reservations at this time.</div>
            ) : (
              bookings.map(b => (
                <div key={b.id} className={`glass-panel booking-list-card ${b.status === 'CANCELLED' ? 'cancelled' : ''}`}>
                  <div className="booking-list-header">
                    <span className="booking-resource-badge">{b.resource.name}</span>
                    <span className={`badge badge-${
                      b.status === 'CONFIRMED' ? 'success' : 'danger'
                    }`}>
                      {b.status}
                    </span>
                  </div>

                  <div className="booking-list-body">
                    <h4>{b.purpose}</h4>
                    <p className="booking-time-item">
                      <Clock size={12} /> {new Date(b.startTime).toLocaleString()} - {new Date(b.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                    <p className="booking-reserved-by">Reserved by: {b.employee.fullName}</p>
                  </div>

                  {b.status === 'CONFIRMED' && (
                    <div className="booking-list-footer">
                      <button className="btn btn-secondary btn-sm cancel-btn" onClick={() => handleCancel(b.id)}>
                        Cancel Booking
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Booking Form Modal */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content glass-panel animate-fade-in">
            <div className="modal-header">
              <h3>Reserve Resource</h3>
              <button className="modal-close" onClick={() => setIsModalOpen(false)}><X size={18} /></button>
            </div>

            <form onSubmit={handleSubmit} className="modal-form">
              {error && (
                <div className="error-banner">
                  <AlertCircle size={18} />
                  <span>{error}</span>
                </div>
              )}

              {success && (
                <div className="success-banner">
                  <CheckCircle size={18} />
                  <span>{success}</span>
                </div>
              )}

              <div className="form-group">
                <label className="form-label">Select Resource *</label>
                <select
                  required
                  className="form-select"
                  value={formData.resourceId}
                  onChange={(e) => setFormData(prev => ({ ...prev, resourceId: e.target.value }))}
                >
                  <option value="">Select Resource</option>
                  {resources
                    .filter(r => r.isActive)
                    .map(r => (
                      <option key={r.id} value={r.id}>
                        [{r.type}] {r.name}
                      </option>
                    ))}
                </select>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Start Time *</label>
                  <input
                    type="datetime-local"
                    required
                    className="form-input"
                    value={formData.startTime}
                    onChange={(e) => setFormData(prev => ({ ...prev, startTime: e.target.value }))}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">End Time *</label>
                  <input
                    type="datetime-local"
                    required
                    className="form-input"
                    value={formData.endTime}
                    onChange={(e) => setFormData(prev => ({ ...prev, endTime: e.target.value }))}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Purpose *</label>
                <textarea
                  required
                  className="form-textarea"
                  rows={3}
                  value={formData.purpose}
                  onChange={(e) => setFormData(prev => ({ ...prev, purpose: e.target.value }))}
                  placeholder="e.g. Design review meeting with development team"
                />
              </div>

              <div className="booking-info-note">
                <HelpCircle size={14} />
                <span>Note: Resource reservations are capped at a maximum of 8 consecutive hours.</span>
              </div>

              <button type="submit" disabled={loading} className="btn btn-primary modal-submit">
                {loading ? <span className="spinner"></span> : 'Reserve Slot'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Bookings;
