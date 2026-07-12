import React, { useState, useEffect } from 'react';
import Header from '../components/Header';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import {
  CheckSquare,
  AlertTriangle,
  Lock,
  Plus,
  Play,
  Check,
  AlertOctagon,
  Wrench,
  X,
  User,
  Building
} from 'lucide-react';
import './Audits.css';

interface Auditor {
  id: string;
  fullName: string;
}

interface AuditCycle {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: string;
  assignments: { employee: { fullName: string } }[];
  _count?: { results: number };
}

interface AuditResult {
  assetId: string;
  verification: 'VERIFIED' | 'MISSING' | 'DAMAGED' | 'NOT_CHECKED';
  checkedAt?: string;
  asset: { id: string; name: string; tag: string; category: { name: string } };
}

interface Discrepancy {
  id: string;
  issue: string;
  createdAt: string;
  asset: { name: string; tag: string };
}

const Audits: React.FC = () => {
  const { user, hasPermission } = useAuth();

  const [cycles, setCycles] = useState<AuditCycle[]>([]);
  const [employees, setEmployees] = useState<Auditor[]>([]);
  const [departments, setDepartments] = useState<{ id: string; name: string }[]>([]);

  // Detailed cycle view
  const [selectedCycle, setSelectedCycle] = useState<AuditCycle | null>(null);
  const [results, setResults] = useState<AuditResult[]>([]);
  const [discrepancies, setDiscrepancies] = useState<Discrepancy[]>([]);

  // Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newCycle, setNewCycle] = useState({
    name: '',
    departmentId: '',
    startDate: '',
    endDate: '',
    auditorIds: [] as string[]
  });

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const fetchData = async () => {
    try {
      const [cycleRes, empRes, deptRes] = await Promise.all([
        api.get('/audits'),
        api.get('/org/employees?limit=100'),
        api.get('/org/departments')
      ]);
      setCycles(cycleRes.data.data);
      setEmployees(empRes.data.data);
      setDepartments(deptRes.data.data);
    } catch (err) {
      console.error('Failed to load audit metadata', err);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreateCycle = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await api.post('/audits', newCycle);
      setIsModalOpen(false);
      setNewCycle({ name: '', departmentId: '', startDate: '', endDate: '', auditorIds: [] });
      fetchData();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to schedule audit cycle');
    } finally {
      setLoading(false);
    }
  };

  const handleStartCycle = async (id: string) => {
    try {
      await api.post(`/audits/${id}/start`);
      fetchData();
      if (selectedCycle?.id === id) {
        handleSelectCycle(id);
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to start audit cycle');
    }
  };

  const handleSelectCycle = async (id: string) => {
    try {
      const res = await api.get(`/audits/${id}`);
      setSelectedCycle(res.data.data);
      setResults(res.data.data.results);
      setDiscrepancies(res.data.data.discrepancies);
    } catch (err) {
      console.error('Failed to fetch cycle details', err);
    }
  };

  const handleLogResult = async (assetId: string, verification: 'VERIFIED' | 'MISSING' | 'DAMAGED') => {
    if (!selectedCycle) return;
    try {
      await api.post(`/audits/${selectedCycle.id}/results`, { assetId, verification });
      // Re-fetch details to sync discrepancies lists
      handleSelectCycle(selectedCycle.id);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to record audit status');
    }
  };

  const handleLockCycle = async (id: string) => {
    if (!window.confirm('Locking this cycle is permanent and requires all assets to be verified. Proceed?')) return;
    try {
      await api.post(`/audits/${id}/lock`);
      handleSelectCycle(id);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to lock cycle. Check if all items are audited.');
    }
  };

  return (
    <div className="main-content">
      <Header title="Asset Audits" />

      {/* Toolbar */}
      <div className="audits-toolbar glass-panel">
        <p className="subtext">Verify assets checkmarks to track inventory integrity and auto-raise discrepancies.</p>
        {hasPermission('AUDIT_MANAGE') && (
          <button className="btn btn-primary" onClick={() => setIsModalOpen(true)}>
            <Plus size={16} /> Schedule Cycle
          </button>
        )}
      </div>

      <div className="audits-layout">
        {/* Cycle List */}
        <div className="cycles-list-section">
          <h2>Audit Cycles</h2>
          <div className="cycles-grid">
            {cycles.map(c => (
              <div
                key={c.id}
                className={`glass-panel cycle-card ${selectedCycle?.id === c.id ? 'active' : ''}`}
                onClick={() => handleSelectCycle(c.id)}
              >
                <div className="cycle-card-header">
                  <h3>{c.name}</h3>
                  <span className={`badge badge-${
                    c.status === 'DRAFT' ? 'info' :
                    c.status === 'IN_PROGRESS' ? 'warning' : 'success'
                  }`}>
                    {c.status.replace('_', ' ')}
                  </span>
                </div>

                <div className="cycle-card-body">
                  <p className="cycle-date-text">
                    <CheckSquare size={12} /> {new Date(c.startDate).toLocaleDateString()} - {new Date(c.endDate).toLocaleDateString()}
                  </p>
                  <div className="auditor-avatars">
                    {c.assignments.map((a, idx) => (
                      <span key={idx} className="auditor-name-tag" title={a.employee.fullName}>
                        <User size={10} /> {a.employee.fullName.split(' ')[0]}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="cycle-card-footer" onClick={(e) => e.stopPropagation()}>
                  {c.status === 'DRAFT' && hasPermission('AUDIT_MANAGE') && (
                    <button className="btn btn-primary btn-sm" onClick={() => handleStartCycle(c.id)}>
                      <Play size={12} /> Start Cycle
                    </button>
                  )}
                  {c.status === 'IN_PROGRESS' && hasPermission('AUDIT_MANAGE') && (
                    <button className="btn btn-secondary btn-sm" onClick={() => handleLockCycle(c.id)}>
                      <Lock size={12} /> Lock Cycle
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Selected Cycle Results and Discrepancies */}
        <div className="cycle-detail-view">
          {selectedCycle ? (
            <div className="detail-panel glass-panel animate-fade-in">
              <div className="detail-header-block">
                <h2>{selectedCycle.name} Detail view</h2>
                <span className="badge badge-info">{selectedCycle.status}</span>
              </div>

              {/* Checklist Section */}
              <div className="audit-checklist-section">
                <h3>Assets Audit Checklist</h3>
                <div className="checklist-table-wrapper">
                  <table className="checklist-table">
                    <thead>
                      <tr>
                        <th>Asset Tag</th>
                        <th>Name</th>
                        <th>Category</th>
                        <th>Verification Status</th>
                        {selectedCycle.status === 'IN_PROGRESS' && <th>Action Checklist</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {results.map(r => (
                        <tr key={r.assetId}>
                          <td><strong>{r.asset.tag}</strong></td>
                          <td>{r.asset.name}</td>
                          <td>{r.asset.category.name}</td>
                          <td>
                            <span className={`badge badge-${
                              r.verification === 'VERIFIED' ? 'success' :
                              r.verification === 'MISSING' ? 'warning' :
                              r.verification === 'DAMAGED' ? 'danger' : 'info'
                            }`}>
                              {r.verification.replace('_', ' ')}
                            </span>
                          </td>
                          {selectedCycle.status === 'IN_PROGRESS' && (
                            <td>
                              <div className="checklist-actions">
                                <button
                                  className="btn btn-secondary btn-sm check-btn success"
                                  onClick={() => handleLogResult(r.assetId, 'VERIFIED')}
                                  title="Verified Present"
                                >
                                  <Check size={14} />
                                </button>
                                <button
                                  className="btn btn-secondary btn-sm check-btn warning"
                                  onClick={() => handleLogResult(r.assetId, 'MISSING')}
                                  title="Flag Missing"
                                >
                                  <AlertOctagon size={14} />
                                </button>
                                <button
                                  className="btn btn-secondary btn-sm check-btn danger"
                                  onClick={() => handleLogResult(r.assetId, 'DAMAGED')}
                                  title="Flag Damaged"
                                >
                                  <Wrench size={14} />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Discrepancies Section */}
              <div className="audit-discrepancies-section">
                <h3>Discrepancies Raised</h3>
                {discrepancies.length === 0 ? (
                  <p className="no-discrepancies">No discrepancies flagged during this cycle.</p>
                ) : (
                  <div className="discrepancy-list">
                    {discrepancies.map(d => (
                      <div key={d.id} className="discrepancy-item glass-panel">
                        <AlertTriangle size={18} className="discrepancy-icon" />
                        <div className="discrepancy-details">
                          <p>
                            Asset <strong>{d.asset.name} ({d.asset.tag})</strong> was flagged as{' '}
                            <span className="discrepancy-status-text">{d.issue}</span>
                          </p>
                          <span className="discrepancy-time">Flagged: {new Date(d.createdAt).toLocaleString()}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="empty-detail glass-panel">
              <CheckSquare size={48} />
              <p>Select an audit cycle on the left to manage checklists and discrepancies</p>
            </div>
          )}
        </div>
      </div>

      {/* Schedule Audit Modal */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content glass-panel animate-fade-in">
            <div className="modal-header">
              <h3>Schedule New Audit Cycle</h3>
              <button className="modal-close" onClick={() => setIsModalOpen(false)}><X size={18} /></button>
            </div>

            <form onSubmit={handleCreateCycle} className="modal-form">
              {error && (
                <div className="error-banner">
                  <AlertCircle size={18} />
                  <span>{error}</span>
                </div>
              )}

              <div className="form-group">
                <label className="form-label">Audit Cycle Name *</label>
                <input
                  type="text"
                  required
                  className="form-input"
                  value={newCycle.name}
                  onChange={(e) => setNewCycle(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g. Q3 Hardware Audit Cycle"
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Department Scope (Optional)</label>
                  <select
                    className="form-select"
                    value={newCycle.departmentId}
                    onChange={(e) => setNewCycle(prev => ({ ...prev, departmentId: e.target.value }))}
                  >
                    <option value="">Full Enterprise (All Assets)</option>
                    {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Start Date *</label>
                  <input
                    type="date"
                    required
                    className="form-input"
                    value={newCycle.startDate}
                    onChange={(e) => setNewCycle(prev => ({ ...prev, startDate: e.target.value }))}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">End Date *</label>
                  <input
                    type="date"
                    required
                    className="form-input"
                    value={newCycle.endDate}
                    onChange={(e) => setNewCycle(prev => ({ ...prev, endDate: e.target.value }))}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Assign Auditors (Multi-select) *</label>
                <select
                  multiple
                  required
                  className="form-select auditor-multi-select"
                  value={newCycle.auditorIds}
                  onChange={(e) => {
                    const options = Array.from(e.target.selectedOptions, option => option.value);
                    setNewCycle(prev => ({ ...prev, auditorIds: options }));
                  }}
                >
                  {employees.map(emp => (
                    <option key={emp.id} value={emp.id}>{emp.fullName}</option>
                  ))}
                </select>
                <span className="subtext">Hold Ctrl (Windows) or Cmd (Mac) to select multiple auditors.</span>
              </div>

              <button type="submit" disabled={loading} className="btn btn-primary modal-submit">
                {loading ? <span className="spinner"></span> : 'Schedule Cycle'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Audits;
