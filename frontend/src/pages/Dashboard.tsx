import React, { useState, useEffect } from 'react';
import Header from '../components/Header';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts';
import {
  Box,
  CheckCircle,
  AlertTriangle,
  History,
  Activity,
  ArrowRight,
  ThumbsUp,
  ThumbsDown
} from 'lucide-react';
import './Dashboard.css';

interface Stats {
  totalAssets: number;
  availableAssets: number;
  allocatedAssets: number;
  maintenanceAssets: number;
  lostAssets: number;
  pendingMaintenance: number;
  activeBookings: number;
  pendingTransfers: number;
  overdueReturnsCount: number;
  resourcesAvailableCount: number;
  upcomingAuditsCount: number;
}

interface CategoryDist {
  category: string;
  count: number;
}

interface DeptAlloc {
  department: string;
  count: number;
}

interface Log {
  id: string;
  action: string;
  entity: string;
  createdAt: string;
  actor?: {
    email: string;
    employee?: { fullName: string } | null;
  } | null;
}

const COLORS = ['#6366f1', '#a855f7', '#10b981', '#f59e0b', '#ef4444', '#06b6d4'];

const Dashboard: React.FC = () => {
  const { hasPermission } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [catData, setCatData] = useState<CategoryDist[]>([]);
  const [deptData, setDeptData] = useState<DeptAlloc[]>([]);
  const [logs, setLogs] = useState<Log[]>([]);
  const [pendingTransfers, setPendingTransfers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    try {
      const canViewDashboard = hasPermission('DASHBOARD_VIEW');
      const canViewReports = hasPermission('REPORT_VIEW');
      const canApprove = hasPermission('TRANSFER_APPROVE');

      const [statsRes, catRes, deptRes, logsRes, transfersRes] = await Promise.allSettled([
        canViewDashboard ? api.get('/reports/stats') : Promise.resolve(null),
        canViewDashboard ? api.get('/reports/charts/category-distribution') : Promise.resolve(null),
        canViewDashboard ? api.get('/reports/charts/department-allocation') : Promise.resolve(null),
        canViewReports ? api.get('/reports/activity-logs') : Promise.resolve(null),
        canApprove ? api.get('/allocations/transfers') : Promise.resolve(null)
      ]);

      if (statsRes.status === 'fulfilled' && statsRes.value) {
        setStats(statsRes.value.data.data);
      }
      if (catRes.status === 'fulfilled' && catRes.value) {
        setCatData(catRes.value.data.data);
      }
      if (deptRes.status === 'fulfilled' && deptRes.value) {
        setDeptData(deptRes.value.data.data);
      }
      if (logsRes.status === 'fulfilled' && logsRes.value) {
        setLogs(logsRes.value.data.data);
      }
      if (transfersRes.status === 'fulfilled' && transfersRes.value) {
        setPendingTransfers(transfersRes.value.data.data);
      }
    } catch (err) {
      console.error('Failed to fetch dashboard data', err);
    } finally {
      setLoading(false);
    }
  };

  const handleTransferDecision = async (id: string, decision: 'APPROVED' | 'REJECTED') => {
    const comment = window.prompt(`Enter decision comment (optional) for ${decision.toLowerCase()}:`);
    if (comment === null) return;

    try {
      await api.post(`/allocations/transfer/${id}/decision`, {
        decision,
        comment: comment || undefined
      });
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to submit transfer decision.');
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="main-content">
        <Header title="Dashboard" />
        <div className="dashboard-loading">
          <span className="spinner"></span>
          <p>Analyzing system telemetry...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="main-content">
      <Header title="Dashboard Overview" />

      {/* KPI Cards */}
      <div className="kpi-grid">
        <div className="glass-panel kpi-card">
          <div className="kpi-icon total"><Box size={24} /></div>
          <div className="kpi-details">
            <h3>{stats?.totalAssets || 0}</h3>
            <p>Total Assets</p>
          </div>
        </div>

        <div className="glass-panel kpi-card">
          <div className="kpi-icon success"><CheckCircle size={24} /></div>
          <div className="kpi-details">
            <h3>{stats?.availableAssets || 0}</h3>
            <p>Available Assets</p>
          </div>
        </div>

        <div className="glass-panel kpi-card">
          <div className="kpi-icon warning"><CheckCircle size={24} /></div>
          <div className="kpi-details">
            <h3>{stats?.allocatedAssets || 0}</h3>
            <p>Allocated Assets</p>
          </div>
        </div>

        <div className="glass-panel kpi-card">
          <div className="kpi-icon danger"><AlertTriangle size={24} /></div>
          <div className="kpi-details">
            <h3>{stats?.maintenanceAssets || 0}</h3>
            <p>Under Maintenance</p>
          </div>
        </div>
      </div>

      {/* Extra Telemetry Row */}
      <div className="telemetry-bar glass-panel" style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '1rem', textAlign: 'center', padding: '1rem 0' }}>
        <div className="telemetry-item">
          <span>Active Bookings</span>
          <strong style={{ fontSize: '1.2rem', display: 'block', marginTop: '0.25rem' }}>{stats?.activeBookings || 0}</strong>
        </div>
        <div className="telemetry-divider" style={{ width: '1px', background: 'rgba(255,255,255,0.08)', height: '100%' }}></div>
        <div className="telemetry-item">
          <span>Pending Maintenance</span>
          <strong style={{ fontSize: '1.2rem', display: 'block', marginTop: '0.25rem' }}>{stats?.pendingMaintenance || 0}</strong>
        </div>
        <div className="telemetry-divider" style={{ width: '1px', background: 'rgba(255,255,255,0.08)', height: '100%' }}></div>
        <div className="telemetry-item">
          <span>Pending Transfers</span>
          <strong style={{ fontSize: '1.2rem', display: 'block', marginTop: '0.25rem' }}>{stats?.pendingTransfers || 0}</strong>
        </div>
        <div className="telemetry-divider" style={{ width: '1px', background: 'rgba(255,255,255,0.08)', height: '100%' }}></div>
        <div className="telemetry-item">
          <span>Resources Available</span>
          <strong style={{ fontSize: '1.2rem', display: 'block', marginTop: '0.25rem', color: 'var(--accent-primary)' }}>{stats?.resourcesAvailableCount || 0}</strong>
        </div>
        <div className="telemetry-divider" style={{ width: '1px', background: 'rgba(255,255,255,0.08)', height: '100%' }}></div>
        <div className="telemetry-item">
          <span>Overdue Returns</span>
          <strong style={{ fontSize: '1.2rem', display: 'block', marginTop: '0.25rem', color: '#f59e0b' }}>{stats?.overdueReturnsCount || 0}</strong>
        </div>
        <div className="telemetry-divider" style={{ width: '1px', background: 'rgba(255,255,255,0.08)', height: '100%' }}></div>
        <div className="telemetry-item">
          <span>Upcoming Audits</span>
          <strong style={{ fontSize: '1.2rem', display: 'block', marginTop: '0.25rem', color: '#10b981' }}>{stats?.upcomingAuditsCount || 0}</strong>
        </div>
      </div>

      {/* Charts Section */}
      <div className="charts-grid">
        <div className="glass-panel chart-container">
          <h3>Category Distribution</h3>
          {catData.length === 0 ? (
            <div className="no-data">No data available</div>
          ) : (
            <div className="chart-wrapper">
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie
                    data={catData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="count"
                    nameKey="category"
                  >
                    {catData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      background: 'rgba(17, 24, 44, 0.95)',
                      border: '1px solid rgba(255,255,255,0.08)',
                      borderRadius: '8px',
                      color: '#fff'
                    }}
                  />
                  <Legend verticalAlign="bottom" height={36} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="glass-panel chart-container">
          <h3>Allocations by Department</h3>
          {deptData.length === 0 ? (
            <div className="no-data">No active allocations</div>
          ) : (
            <div className="chart-wrapper">
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={deptData}>
                  <XAxis dataKey="department" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: 'rgba(255,255,255,0.02)' }}
                    contentStyle={{
                      background: 'rgba(17, 24, 44, 0.95)',
                      border: '1px solid rgba(255,255,255,0.08)',
                      borderRadius: '8px',
                      color: '#fff'
                    }}
                  />
                  <Bar dataKey="count" fill="url(#colorBarGrad)" radius={[4, 4, 0, 0]}>
                    <defs>
                      <linearGradient id="colorBarGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.8}/>
                        <stop offset="95%" stopColor="#a855f7" stopOpacity={0.8}/>
                      </linearGradient>
                    </defs>
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Dashboard Double Row: Actions Inbox + Audit Logs */}
      <div className="dashboard-double-row" style={{ display: 'grid', gridTemplateColumns: hasPermission('TRANSFER_APPROVE') && pendingTransfers.length > 0 ? '1.1fr 0.9fr' : '1fr', gap: '2rem', marginTop: '2rem' }}>
        {/* Pending Transfer Requests (Only for Approvers) */}
        {hasPermission('TRANSFER_APPROVE') && pendingTransfers.length > 0 && (
          <div className="activity-section glass-panel">
            <div className="section-title">
              <Activity size={18} />
              <h3>Pending Transfer Requests Inbox</h3>
            </div>
            <div className="activity-list">
              {pendingTransfers.map((req) => (
                <div key={req.id} className="activity-item" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '0.75rem', padding: '1rem 0' }}>
                  <div className="activity-detail">
                    <p style={{ fontSize: '0.95rem', lineHeight: '1.4' }}>
                      <strong>{req.fromEmployee.fullName}</strong> wishes to transfer asset <strong>{req.asset.name} ({req.asset.tag})</strong> to <strong>{req.toEmployee.fullName}</strong>.
                    </p>
                    {req.reason && (
                      <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontStyle: 'italic', marginTop: '0.35rem', background: 'rgba(255,255,255,0.02)', padding: '0.5rem', borderRadius: '4px' }}>
                        Reason: "{req.reason}"
                      </p>
                    )}
                    <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.75rem' }}>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => handleTransferDecision(req.id, 'APPROVED')}>
                        <ThumbsUp size={12} /> Approve
                      </button>
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => handleTransferDecision(req.id, 'REJECTED')}>
                        <ThumbsDown size={12} /> Reject
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Recent Activity Log list */}
        <div className="activity-section glass-panel">
          <div className="section-title">
            <History size={18} />
            <h3>System Audit Log (Last 10 Actions)</h3>
          </div>
          <div className="activity-list">
            {logs.slice(0, 10).map((log) => (
              <div key={log.id} className="activity-item">
                <div className="activity-badge-container">
                  <span className="activity-badge"><Activity size={14} /></span>
                </div>
                <div className="activity-detail">
                  <p>
                    <strong>{log.actor?.employee?.fullName || log.actor?.email || 'System'}</strong> performed{' '}
                    <span className="action-tag">{log.action}</span> on{' '}
                    <span className="entity-tag">{log.entity}</span>
                  </p>
                  <span className="activity-time">
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
