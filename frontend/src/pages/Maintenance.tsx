import React, { useState, useEffect } from 'react';
import Header from '../components/Header';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import {
  Wrench,
  User,
  AlertTriangle,
  Clock,
  CheckCircle2,
  XCircle,
  Plus,
  X,
  Filter
} from 'lucide-react';
import './Maintenance.css';

interface MaintenanceRequest {
  id: string;
  issueSummary: string;
  description?: string;
  status: string;
  priority: string;
  createdAt: string;
  asset: { name: string; tag: string };
  assignments: { id: string; technician: { fullName: string } }[];
}

interface Technician {
  id: string;
  fullName: string;
  specialty?: string;
}

const COLUMNS = [
  { title: 'Pending Approval', status: 'PENDING', class: 'm-pending' },
  { title: 'Approved', status: 'APPROVED', class: 'm-approved' },
  { title: 'Assigned', status: 'ASSIGNED', class: 'm-assigned' },
  { title: 'In Progress', status: 'IN_PROGRESS', class: 'm-progress' },
  { title: 'Resolved', status: 'RESOLVED', class: 'm-resolved' }
];

const Maintenance: React.FC = () => {
  const { hasPermission } = useAuth();

  const [requests, setRequests] = useState<MaintenanceRequest[]>([]);
  const [technicians, setTechnicians] = useState<Technician[]>([]);

  // Modals
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<MaintenanceRequest | null>(null);

  // Forms
  const [newRequest, setNewRequest] = useState({
    assetId: '',
    issueSummary: '',
    description: '',
    priority: 'NORMAL'
  });

  const [assignTechId, setAssignTechId] = useState('');
  const [updateStatus, setUpdateStatus] = useState('');

  const [assets, setAssets] = useState<{ id: string; name: string; tag: string }[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const fetchData = async () => {
    try {
      const [reqRes, techRes] = await Promise.all([
        api.get('/maintenance'),
        api.get('/maintenance/technicians')
      ]);
      setRequests(reqRes.data.data);
      setTechnicians(techRes.data.data);
    } catch (err) {
      console.error('Failed to load maintenance requests', err);
    }
  };

  const fetchAssetsList = async () => {
    try {
      const res = await api.get('/assets?limit=100');
      setAssets(res.data.data);
    } catch (err) {
      console.error('Failed to load assets', err);
    }
  };

  useEffect(() => {
    fetchData();
    fetchAssetsList();
  }, []);

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await api.post('/maintenance', newRequest);
      setIsModalOpen(false);
      setNewRequest({ assetId: '', issueSummary: '', description: '', priority: 'NORMAL' });
      fetchData();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to file maintenance request');
    } finally {
      setLoading(false);
    }
  };

  const handleApproval = async (id: string, decision: 'APPROVED' | 'REJECTED') => {
    try {
      await api.post(`/maintenance/${id}/approve`, { decision, comment: `Actioned by manager` });
      fetchData();
      setSelectedRequest(null);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to update approval');
    }
  };

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRequest || !assignTechId) return;

    try {
      await api.post(`/maintenance/${selectedRequest.id}/assign`, { technicianId: assignTechId });
      setAssignTechId('');
      fetchData();
      setSelectedRequest(null);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to assign technician');
    }
  };

  const handleStatusTransition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRequest || !updateStatus) return;

    try {
      await api.put(`/maintenance/${selectedRequest.id}/status`, { status: updateStatus });
      setUpdateStatus('');
      fetchData();
      setSelectedRequest(null);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to transition status');
    }
  };

  return (
    <div className="main-content">
      <Header title="Maintenance Kanban" />

      {/* Toolbar */}
      <div className="maintenance-toolbar glass-panel">
        <p className="subtext">Drag-and-drop actions are monitored by organization ledger log entries.</p>
        {hasPermission('MAINT_CREATE') && (
          <button className="btn btn-primary" onClick={() => setIsModalOpen(true)}>
            <Plus size={16} /> File Request
          </button>
        )}
      </div>

      {/* Kanban Board */}
      <div className="kanban-board">
        {COLUMNS.map(col => {
          const colRequests = requests.filter(r => r.status === col.status);
          return (
            <div key={col.status} className={`kanban-column ${col.class}`}>
              <div className="column-header">
                <h3>{col.title}</h3>
                <span className="column-count">{colRequests.length}</span>
              </div>

              <div className="column-cards">
                {colRequests.map(req => (
                  <div
                    key={req.id}
                    className="kanban-card glass-panel animate-fade-in"
                    onClick={() => setSelectedRequest(req)}
                  >
                    <div className="card-top">
                      <span className="asset-tag">{req.asset.tag}</span>
                      <span className={`priority-tag p-${req.priority.toLowerCase()}`}>
                        {req.priority}
                      </span>
                    </div>

                    <h4 className="issue-title">{req.issueSummary}</h4>
                    <p className="asset-info">{req.asset.name}</p>

                    <div className="card-footer">
                      <span className="time-badge">
                        <Clock size={12} /> {new Date(req.createdAt).toLocaleDateString()}
                      </span>

                      {req.assignments.length > 0 && (
                        <span className="tech-assigned-badge">
                          <User size={12} /> {req.assignments[0].technician.fullName.split(' ')[0]}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Request Details Dialog */}
      {selectedRequest && (
        <div className="modal-overlay" onClick={() => setSelectedRequest(null)}>
          <div className="modal-content glass-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Maintenance Ticket Details</h3>
              <button className="modal-close" onClick={() => setSelectedRequest(null)}><X size={18} /></button>
            </div>

            <div className="ticket-details">
              <div className="details-header">
                <h2>{selectedRequest.issueSummary}</h2>
                <div className="details-tags">
                  <span className="asset-tag-pill">{selectedRequest.asset.tag}</span>
                  <span className={`priority-tag p-${selectedRequest.priority.toLowerCase()}`}>{selectedRequest.priority} Priority</span>
                  <span className="badge badge-info">{selectedRequest.status}</span>
                </div>
              </div>

              <p className="ticket-description">
                <strong>Description:</strong> {selectedRequest.description || 'No description provided.'}
              </p>

              {/* Assignments Display */}
              {selectedRequest.assignments.length > 0 && (
                <div className="ticket-assignment-info">
                  <strong>Assigned Technician:</strong> {selectedRequest.assignments[0].technician.fullName}
                </div>
              )}

              {/* Actions depending on role and status */}
              {hasPermission('MAINT_APPROVE') && (
                <div className="ticket-actions-section">
                  {/* Approve/Reject actions for PENDING */}
                  {selectedRequest.status === 'PENDING' && (
                    <div className="action-row">
                      <h4>Review Ticket</h4>
                      <div className="btn-group">
                        <button className="btn btn-primary" onClick={() => handleApproval(selectedRequest.id, 'APPROVED')}>
                          Approve Request
                        </button>
                        <button className="btn btn-danger" onClick={() => handleApproval(selectedRequest.id, 'REJECTED')}>
                          Reject Request
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Assign tech action for APPROVED */}
                  {selectedRequest.status === 'APPROVED' && (
                    <form onSubmit={handleAssign} className="action-form">
                      <div className="form-group">
                        <label className="form-label">Assign Technician</label>
                        <select
                          required
                          className="form-select"
                          value={assignTechId}
                          onChange={(e) => setAssignTechId(e.target.value)}
                        >
                          <option value="">Select Technician</option>
                          {technicians.map(t => <option key={t.id} value={t.id}>{t.fullName} ({t.specialty || 'General'})</option>)}
                        </select>
                      </div>
                      <button type="submit" className="btn btn-primary btn-sm">Assign</button>
                    </form>
                  )}

                  {/* Status transitions for active tickets */}
                  {['ASSIGNED', 'IN_PROGRESS'].includes(selectedRequest.status) && (
                    <form onSubmit={handleStatusTransition} className="action-form">
                      <div className="form-group">
                        <label className="form-label">Update Pipeline Status</label>
                        <select
                          required
                          className="form-select"
                          value={updateStatus}
                          onChange={(e) => setUpdateStatus(e.target.value)}
                        >
                          <option value="">Select Status</option>
                          {selectedRequest.status === 'ASSIGNED' && (
                            <option value="IN_PROGRESS">Start Maintenance (In Progress)</option>
                          )}
                          <option value="RESOLVED">Resolve Issue</option>
                          <option value="CANCELLED">Cancel Ticket</option>
                        </select>
                      </div>
                      <button type="submit" className="btn btn-primary btn-sm">Update Status</button>
                    </form>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* File Request Modal */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content glass-panel animate-fade-in">
            <div className="modal-header">
              <h3>File Maintenance Request</h3>
              <button className="modal-close" onClick={() => setIsModalOpen(false)}><X size={18} /></button>
            </div>

            <form onSubmit={handleCreateRequest} className="modal-form">
              {error && (
                <div className="error-banner">
                  <AlertCircle size={18} />
                  <span>{error}</span>
                </div>
              )}

              <div className="form-group">
                <label className="form-label">Select Damaged/Defective Asset *</label>
                <select
                  required
                  className="form-select"
                  value={newRequest.assetId}
                  onChange={(e) => setNewRequest(prev => ({ ...prev, assetId: e.target.value }))}
                >
                  <option value="">Select Asset</option>
                  {assets.map(a => <option key={a.id} value={a.id}>[{a.tag}] {a.name}</option>)}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Issue Summary *</label>
                <input
                  type="text"
                  required
                  className="form-input"
                  value={newRequest.issueSummary}
                  onChange={(e) => setNewRequest(prev => ({ ...prev, issueSummary: e.target.value }))}
                  placeholder="e.g. Screen flickering on startup"
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Priority *</label>
                  <select
                    className="form-select"
                    value={newRequest.priority}
                    onChange={(e) => setNewRequest(prev => ({ ...prev, priority: e.target.value }))}
                  >
                    <option value="LOW">Low</option>
                    <option value="NORMAL">Normal</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Detailed Description</label>
                <textarea
                  className="form-textarea"
                  rows={3}
                  value={newRequest.description}
                  onChange={(e) => setNewRequest(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Provide any additional details or error messages..."
                />
              </div>

              <button type="submit" disabled={loading} className="btn btn-primary modal-submit">
                {loading ? <span className="spinner"></span> : 'Submit Request'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Maintenance;
