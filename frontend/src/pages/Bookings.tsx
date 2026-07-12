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
  const [calendarView, setCalendarView] = useState<'MONTH' | 'WEEK' | 'DAY'>('MONTH');
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());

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

  const getBookingErrorMessage = (err: any): string => {
    const backendMessage = err.response?.data?.error?.message || err.response?.data?.message;
    const backendFields = err.response?.data?.error?.fields;

    if (backendFields && typeof backendFields === 'object') {
      const fieldMessages = Object.entries(backendFields)
        .map(([field, message]) => `${field}: ${message}`)
        .join('\n');

      return backendMessage ? `${backendMessage}\n${fieldMessages}` : fieldMessages;
    }

    return backendMessage || 'Failed to create booking. Please resolve conflicts.';
  };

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

    const startDate = new Date(formData.startTime);
    const endDate = new Date(formData.endTime);

    if (!formData.resourceId || !formData.startTime || !formData.endTime || !formData.purpose.trim()) {
      setError('Please fill in the resource, start time, end time, and purpose.');
      setLoading(false);
      return;
    }

    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      setError('Please enter valid start and end times.');
      setLoading(false);
      return;
    }

    if (endDate <= startDate) {
      setError('End time must be after start time.');
      setLoading(false);
      return;
    }

    const durationHours = (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60);
    if (durationHours > 8) {
      setError('Booking duration cannot exceed 8 hours.');
      setLoading(false);
      return;
    }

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
      setError(getBookingErrorMessage(err));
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

  const handlePrevDate = () => {
    setCurrentDate(prev => {
      const newD = new Date(prev);
      if (calendarView === 'MONTH') {
        newD.setMonth(newD.getMonth() - 1);
      } else if (calendarView === 'WEEK') {
        newD.setDate(newD.getDate() - 7);
      } else {
        newD.setDate(newD.getDate() - 1);
      }
      return newD;
    });
  };

  const handleNextDate = () => {
    setCurrentDate(prev => {
      const newD = new Date(prev);
      if (calendarView === 'MONTH') {
        newD.setMonth(newD.getMonth() + 1);
      } else if (calendarView === 'WEEK') {
        newD.setDate(newD.getDate() + 7);
      } else {
        newD.setDate(newD.getDate() + 1);
      }
      return newD;
    });
  };

  const getBookingsOnDate = (date: Date) => {
    return bookings.filter((b: Booking) => {
      if (b.status === 'CANCELLED') return false;
      const bStart = new Date(b.startTime);
      const bEnd = new Date(b.endTime);
      
      const compDate = new Date(date);
      const dStart = new Date(compDate.getFullYear(), compDate.getMonth(), compDate.getDate(), 0, 0, 0);
      const dEnd = new Date(compDate.getFullYear(), compDate.getMonth(), compDate.getDate(), 23, 59, 59);
      
      return (bStart <= dEnd && bEnd >= dStart);
    });
  };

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

      <div className="bookings-layout" style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: '2rem' }}>
        {/* Left Side: Resource Catalog & My Active Reservations */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          <div className="resource-catalog">
            <h3 style={{ margin: '0 0 1rem 0' }}>Available Resources</h3>
            <div className="resource-grid" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {filteredResources.length === 0 ? (
                <div className="empty-catalog glass-panel">No shared resources found.</div>
              ) : (
                filteredResources.map(r => (
                  <div key={r.id} className="glass-panel resource-card" style={{ padding: '1rem' }}>
                    <div className="resource-card-body">
                      <h4 style={{ margin: 0 }}>{r.name}</h4>
                      {r.location && <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0.25rem 0' }}><MapPin size={12} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '4px' }} /> {r.location.name}</p>}
                      {r.capacity && <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0.25rem 0' }}><Users size={12} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '4px' }} /> Seats {r.capacity}</p>}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bookings-list-section">
            <h3 style={{ margin: '0 0 1rem 0' }}>My Reservations</h3>
            <div className="bookings-timeline" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {bookings.filter((b: Booking) => b.employee.fullName === user?.fullName || user?.role === 'ADMIN').length === 0 ? (
                <div className="empty-timeline glass-panel" style={{ padding: '1rem', fontSize: '0.85rem' }}>No reservations at this time.</div>
              ) : (
                bookings
                  .filter((b: Booking) => b.employee.fullName === user?.fullName || user?.role === 'ADMIN')
                  .slice(0, 5)
                  .map(b => (
                    <div key={b.id} className={`glass-panel booking-list-card ${b.status === 'CANCELLED' ? 'cancelled' : ''}`} style={{ padding: '1rem' }}>
                      <div className="booking-list-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                        <span className="booking-resource-badge" style={{ fontSize: '0.75rem', fontWeight: 'bold' }}>{b.resource.name}</span>
                        <span className={`badge badge-${
                          b.status === 'CONFIRMED' ? 'success' : b.status === 'PENDING_APPROVAL' ? 'warning' : 'danger'
                        }`} style={{ fontSize: '0.7rem' }}>
                          {b.status.replace('_', ' ')}
                        </span>
                      </div>
                      <div className="booking-list-body">
                        <h4 style={{ margin: '0.25rem 0', fontSize: '0.9rem' }}>{b.purpose}</h4>
                        <p className="booking-time-item" style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0.25rem 0' }}>
                          <Clock size={12} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '4px' }} />
                          {new Date(b.startTime).toLocaleDateString()} {new Date(b.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                      {b.status === 'CONFIRMED' && (
                        <div className="booking-list-footer" style={{ marginTop: '0.5rem' }}>
                          <button className="btn btn-secondary btn-sm cancel-btn" style={{ padding: '0.2rem 0.5rem', fontSize: '0.75rem' }} onClick={() => handleCancel(b.id)}>
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>

        {/* Right Side: Interactive Calendar Control Center */}
        <div className="glass-panel" style={{ padding: '2rem', height: 'fit-content' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
            {/* Nav controls */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <button className="btn btn-secondary btn-sm" onClick={handlePrevDate}>&larr; Prev</button>
              <button className="btn btn-secondary btn-sm" onClick={() => setCurrentDate(new Date())}>Today</button>
              <button className="btn btn-secondary btn-sm" onClick={handleNextDate}>Next &rarr;</button>
              <h3 style={{ margin: 0 }}>
                {calendarView === 'MONTH' && currentDate.toLocaleDateString([], { month: 'long', year: 'numeric' })}
                {calendarView === 'WEEK' && `Week of ${new Date(currentDate.setDate(currentDate.getDate() - currentDate.getDay())).toLocaleDateString()}`}
                {calendarView === 'DAY' && currentDate.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })}
              </h3>
            </div>

            {/* View selectors */}
            <div style={{ display: 'flex', gap: '0.25rem', background: 'rgba(255,255,255,0.05)', padding: '0.25rem', borderRadius: '6px' }}>
              <button
                className={`btn btn-sm ${calendarView === 'MONTH' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ padding: '0.25rem 0.75rem', fontSize: '0.8rem', border: 'none' }}
                onClick={() => setCalendarView('MONTH')}
              >
                Month
              </button>
              <button
                className={`btn btn-sm ${calendarView === 'WEEK' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ padding: '0.25rem 0.75rem', fontSize: '0.8rem', border: 'none' }}
                onClick={() => setCalendarView('WEEK')}
              >
                Week
              </button>
              <button
                className={`btn btn-sm ${calendarView === 'DAY' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ padding: '0.25rem 0.75rem', fontSize: '0.8rem', border: 'none' }}
                onClick={() => setCalendarView('DAY')}
              >
                Day
              </button>
            </div>
          </div>

          {/* Month Calendar Grid */}
          {calendarView === 'MONTH' && (() => {
            const year = currentDate.getFullYear();
            const month = currentDate.getMonth();
            const firstDay = new Date(year, month, 1);
            const startDayIndex = firstDay.getDay();
            const totalDays = new Date(year, month + 1, 0).getDate();

            const cells: any[] = [];
            // empty offset cells
            for (let i = 0; i < startDayIndex; i++) {
              cells.push(<div key={`empty-${i}`} style={{ height: '80px', opacity: 0.1, border: '1px solid rgba(255,255,255,0.04)' }}></div>);
            }

            // day cells
            for (let dayNum = 1; dayNum <= totalDays; dayNum++) {
              const cellDate = new Date(year, month, dayNum);
              const isToday = new Date().toDateString() === cellDate.toDateString();
              const isSelected = selectedDate.toDateString() === cellDate.toDateString();
              const dateBookings = getBookingsOnDate(cellDate);

              cells.push(
                <div
                  key={`day-${dayNum}`}
                  onClick={() => setSelectedDate(cellDate)}
                  style={{
                    height: '80px',
                    padding: '0.5rem',
                    border: '1px solid rgba(255,255,255,0.04)',
                    background: isSelected ? 'rgba(99,102,241,0.15)' : 'none',
                    cursor: 'pointer',
                    position: 'relative',
                    transition: 'all 0.2s'
                  }}
                  className="calendar-day-cell"
                >
                  <span style={{
                    fontSize: '0.8rem',
                    fontWeight: isToday ? 'bold' : 'normal',
                    color: isToday ? 'var(--accent-primary)' : 'var(--text-primary)',
                    background: isToday ? 'rgba(99,102,241,0.2)' : 'none',
                    padding: isToday ? '0.1rem 0.3rem' : '0',
                    borderRadius: '4px'
                  }}>
                    {dayNum}
                  </span>
                  
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', marginTop: '0.35rem' }}>
                    {dateBookings.slice(0, 2).map((b: Booking) => (
                      <div
                        key={b.id}
                        style={{
                          fontSize: '0.65rem',
                          background: 'rgba(255,255,255,0.06)',
                          padding: '0.1rem 0.25rem',
                          borderRadius: '2px',
                          textOverflow: 'ellipsis',
                          overflow: 'hidden',
                          whiteSpace: 'nowrap',
                          color: b.status === 'PENDING_APPROVAL' ? 'var(--accent-secondary)' : 'var(--text-primary)'
                        }}
                      >
                        {b.resource.name}
                      </div>
                    ))}
                    {dateBookings.length > 2 && (
                      <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)' }}>+{dateBookings.length - 2} more</span>
                    )}
                  </div>
                </div>
              );
            }

            return (
              <div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', textAlign: 'center', fontWeight: 'bold', fontSize: '0.8rem', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>
                  <div>Sun</div><div>Mon</div><div>Tue</div><div>Wed</div><div>Thu</div><div>Fri</div><div>Sat</div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '6px', overflow: 'hidden' }}>
                  {cells}
                </div>
              </div>
            );
          })()}

          {/* Week Calendar List */}
          {calendarView === 'WEEK' && (() => {
            const startOfWeek = new Date(currentDate);
            startOfWeek.setDate(currentDate.getDate() - currentDate.getDay());
            
            const days: any[] = [];
            for (let i = 0; i < 7; i++) {
              const dayDate = new Date(startOfWeek);
              dayDate.setDate(startOfWeek.getDate() + i);
              const dateBookings = getBookingsOnDate(dayDate);

              days.push(
                <div key={`wk-${i}`} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)', padding: '1rem 0' }}>
                  <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                    {dayDate.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' })}
                  </h4>
                  {dateBookings.length === 0 ? (
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>No reservations scheduled.</span>
                  ) : (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                      {dateBookings.map((b: Booking) => (
                        <div key={b.id} style={{ background: 'rgba(255,255,255,0.04)', padding: '0.5rem', borderRadius: '4px', fontSize: '0.8rem', minWidth: '150px' }}>
                          <strong>{b.resource.name}</strong>
                          <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                            {new Date(b.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - {new Date(b.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </div>
                          <div style={{ fontSize: '0.75rem' }}>{b.purpose}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            }
            return <div>{days}</div>;
          })()}

          {/* Day Calendar List */}
          {calendarView === 'DAY' && (() => {
            const dateBookings = getBookingsOnDate(currentDate);
            return (
              <div>
                {dateBookings.length === 0 ? (
                  <p style={{ fontStyle: 'italic', color: 'var(--text-muted)' }}>No reservations scheduled for this day.</p>
                ) : (
                  <div className="flex-column" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    {dateBookings.map((b: Booking) => (
                      <div key={b.id} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.05)', padding: '1rem', borderRadius: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <strong style={{ fontSize: '1rem' }}>{b.resource.name}</strong>
                          <p style={{ margin: '0.25rem 0', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                            {new Date(b.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - {new Date(b.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </p>
                          <p style={{ margin: 0, fontSize: '0.85rem' }}>Purpose: {b.purpose}</p>
                          <span className="subtext">Reserved by {b.employee.fullName}</span>
                        </div>
                        <span className={`badge badge-${
                          b.status === 'CONFIRMED' ? 'success' : b.status === 'PENDING_APPROVAL' ? 'warning' : 'danger'
                        }`}>
                          {b.status.replace('_', ' ')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Selected Date Summary (only shows for Month view) */}
          {calendarView === 'MONTH' && (
            <div style={{ marginTop: '2rem', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '1.5rem' }}>
              <h4 style={{ margin: '0 0 1rem 0' }}>Reservations on {selectedDate.toLocaleDateString([], { month: 'long', day: 'numeric', year: 'numeric' })}:</h4>
              {getBookingsOnDate(selectedDate).length === 0 ? (
                <p style={{ fontStyle: 'italic', color: 'var(--text-muted)', fontSize: '0.85rem', margin: 0 }}>No reservations booked on this date.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {getBookingsOnDate(selectedDate).map((b: Booking) => (
                    <div key={b.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.03)', padding: '0.75rem 1rem', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.04)' }}>
                      <div>
                        <strong>{b.resource.name}</strong> ({b.purpose})
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                          {new Date(b.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - {new Date(b.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          <span style={{ marginLeft: '1rem' }}>By: {b.employee.fullName}</span>
                        </div>
                      </div>
                      <span className={`badge badge-${
                        b.status === 'CONFIRMED' ? 'success' : b.status === 'PENDING_APPROVAL' ? 'warning' : 'danger'
                      }`}>
                        {b.status.replace('_', ' ')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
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
                  <span style={{ whiteSpace: 'pre-line' }}>{error}</span>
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
