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
  AlertCircle,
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
  const [activeTicket, setActiveTicket] = useState<any | null>(null);

  // Forms
  const [newRequest, setNewRequest] = useState({
    assetId: '',
    issueSummary: '',
    description: '',
    priority: 'NORMAL'
  });

  const [assignTechId, setAssignTechId] = useState('');
  const [updateStatus, setUpdateStatus] = useState('');
  const [commentText, setCommentText] = useState('');
  const [attachName, setAttachName] = useState('');
  const [attachUrl, setAttachUrl] = useState('');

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

  const openTicketDetails = async (request: MaintenanceRequest) => {
    setSelectedRequest(request);
    setActiveTicket(null);
    try {
      const res = await api.get(`/maintenance/${request.id}`);
      setActiveTicket(res.data.data);
    } catch (err) {
      console.error('Failed to load ticket details', err);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || !activeTicket) return;
    try {
      const res = await api.post(`/maintenance/${activeTicket.id}/comments`, { comment: commentText });
      setActiveTicket((prev: any) => ({
        ...prev,
        comments: [...(prev.comments || []), res.data.data]
      }));
      setCommentText('');
    } catch (err) {
      alert('Failed to add comment');
    }
  };

  const handleAddAttachment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!attachName.trim() || !attachUrl.trim() || !activeTicket) return;
    try {
      const res = await api.post(`/maintenance/${activeTicket.id}/attachments`, { fileName: attachName, url: attachUrl });
      setActiveTicket((prev: any) => ({
        ...prev,
        attachments: [...(prev.attachments || []), res.data.data]
      }));
      setAttachName('');
      setAttachUrl('');
    } catch (err) {
      alert('Failed to add attachment');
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
                    onClick={() => openTicketDetails(req)}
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
              {/* Threaded Notes Board (Comments) & Attachments Thread */}
              <div style={{ display: 'grid', gridTemplateColumns: '1.25fr 1fr', gap: '2rem', marginTop: '2rem', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '1.5rem' }}>
                {/* Left Column: Comments */}
                <div>
                  <h4 style={{ margin: '0 0 1rem 0' }}>Comments & Threaded Notes</h4>
                  {!activeTicket ? (
                    <p style={{ fontStyle: 'italic', color: 'var(--text-muted)' }}>Loading thread...</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', maxHeight: '300px', overflowY: 'auto', marginBottom: '1.5rem', paddingRight: '0.5rem' }}>
                      {activeTicket.comments?.length === 0 ? (
                        <p style={{ fontStyle: 'italic', color: 'var(--text-muted)', fontSize: '0.85rem' }}>No comments posted yet.</p>
                      ) : (
                        activeTicket.comments.map((comm: any) => (
                          <div key={comm.id} style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', padding: '0.75rem', borderRadius: '6px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                              <strong>{comm.user.employee?.fullName || comm.user.email}</strong>
                              <span>{new Date(comm.createdAt).toLocaleString()}</span>
                            </div>
                            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-primary)' }}>{comm.comment}</p>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {activeTicket && (
                    <form onSubmit={handleAddComment} style={{ display: 'flex', gap: '0.5rem' }}>
                      <input
                        type="text"
                        required
                        className="form-input"
                        style={{ margin: 0 }}
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        placeholder="Add a note or comment to this ticket..."
                      />
                      <button type="submit" className="btn btn-primary" style={{ flexShrink: 0 }}>Send</button>
                    </form>
                  )}
                </div>

                {/* Right Column: Attachments */}
                <div>
                  <h4 style={{ margin: '0 0 1rem 0' }}>File Attachments</h4>
                  {!activeTicket ? (
                    <p style={{ fontStyle: 'italic', color: 'var(--text-muted)' }}>Loading attachments...</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxHeight: '200px', overflowY: 'auto', marginBottom: '1.5rem', paddingRight: '0.5rem' }}>
                      {activeTicket.attachments?.length === 0 ? (
                        <p style={{ fontStyle: 'italic', color: 'var(--text-muted)', fontSize: '0.85rem' }}>No files attached.</p>
                      ) : (
                        activeTicket.attachments.map((attach: any) => (
                          <div key={attach.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.02)', padding: '0.5rem 0.75rem', borderRadius: '4px', border: '1px solid rgba(255,255,255,0.04)', fontSize: '0.85rem' }}>
                            <a href={attach.url} target="_blank" rel="noreferrer" className="text-gradient" style={{ textDecoration: 'underline', wordBreak: 'break-all' }}>
                              {attach.fileName}
                            </a>
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                              {new Date(attach.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {activeTicket && (
                    <form onSubmit={handleAddAttachment} style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', background: 'rgba(255,255,255,0.02)', padding: '1rem', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.04)' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: 'bold' }}>Attach File Link</span>
                      <input
                        type="text"
                        required
                        className="form-input"
                        style={{ margin: 0, padding: '0.35rem 0.5rem', fontSize: '0.8rem' }}
                        value={attachName}
                        onChange={(e) => setAttachName(e.target.value)}
                        placeholder="File Name (e.g. photo.jpg)"
                      />
                      <input
                        type="text"
                        required
                        className="form-input"
                        style={{ margin: 0, padding: '0.35rem 0.5rem', fontSize: '0.8rem' }}
                        value={attachUrl}
                        onChange={(e) => setAttachUrl(e.target.value)}
                        placeholder="File URL (e.g. http://...)"
                      />
                      <button type="submit" className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-end', padding: '0.25rem 0.75rem', fontSize: '0.8rem' }}>Attach</button>
                    </form>
                  )}
                </div>
              </div>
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
