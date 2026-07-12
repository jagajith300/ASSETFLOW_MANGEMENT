import React, { useState, useEffect } from 'react';
import Header from '../components/Header';
import api from '../utils/api';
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
  Activity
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
  const [stats, setStats] = useState<Stats | null>(null);
  const [catData, setCatData] = useState<CategoryDist[]>([]);
  const [deptData, setDeptData] = useState<DeptAlloc[]>([]);
  const [logs, setLogs] = useState<Log[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    try {
      const [statsRes, catRes, deptRes, logsRes] = await Promise.all([
        api.get('/reports/stats'),
        api.get('/reports/charts/category-distribution'),
        api.get('/reports/charts/department-allocation'),
        api.get('/reports/activity-logs')
      ]);
      setStats(statsRes.data.data);
      setCatData(catRes.data.data);
      setDeptData(deptRes.data.data);
      setLogs(logsRes.data.data);
    } catch (err) {
      console.error('Failed to fetch dashboard data', err);
    } finally {
      setLoading(false);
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
      <div className="telemetry-bar glass-panel">
        <div className="telemetry-item">
          <span>Active Bookings</span>
          <strong>{stats?.activeBookings || 0}</strong>
        </div>
        <div className="telemetry-divider"></div>
        <div className="telemetry-item">
          <span>Pending Maintenance Requests</span>
          <strong>{stats?.pendingMaintenance || 0}</strong>
        </div>
        <div className="telemetry-divider"></div>
        <div className="telemetry-item">
          <span>Pending Transfers</span>
          <strong>{stats?.pendingTransfers || 0}</strong>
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
  );
};

export default Dashboard;
