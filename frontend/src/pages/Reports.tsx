import React, { useState, useEffect } from 'react';
import Header from '../components/Header';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import {
  FileSpreadsheet,
  Download,
  Calendar,
  Layers,
  Clock,
  Briefcase,
  Printer
} from 'lucide-react';
import './Reports.css';

interface AuditCycle {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: string;
}

const Reports: React.FC = () => {
  const { hasPermission } = useAuth();
  const [cycles, setCycles] = useState<AuditCycle[]>([]);

  useEffect(() => {
    const fetchCycles = async () => {
      try {
        const res = await api.get('/audits');
        setCycles(res.data.data.filter((c: any) => c.status === 'CLOSED' || c.status === 'IN_PROGRESS'));
      } catch (err) {
        console.error('Failed to load closed audit cycles', err);
      }
    };
    fetchCycles();
  }, []);

  const handleExportAssets = () => {
    const token = localStorage.getItem('accessToken');
    window.open(`http://localhost:4000/api/reports/export/assets?Authorization=Bearer ${token}`);
  };

  const handleExportAudit = (cycleId: string) => {
    const token = localStorage.getItem('accessToken');
    window.open(`http://localhost:4000/api/reports/export/audit-results/${cycleId}?Authorization=Bearer ${token}`);
  };

  const handlePrintPDF = () => {
    window.print();
  };

  return (
    <div className="main-content">
      <Header title="Reports & Exporters" />

      <div className="reports-layout">
        {/* Core Asset Reports */}
        <div className="glass-panel report-box-card animate-fade-in">
          <div className="report-card-heading">
            <FileSpreadsheet size={24} className="report-icon" />
            <div>
              <h3>Asset Catalog CSV</h3>
              <p className="subtext">Generates a complete spreadsheet ledger containing all system assets, serials, costs, and locations.</p>
            </div>
          </div>
          <button className="btn btn-primary" onClick={handleExportAssets}>
            <Download size={16} /> Download CSV
          </button>
        </div>

        {/* PDF / Printer Reports */}
        <div className="glass-panel report-box-card animate-fade-in">
          <div className="report-card-heading">
            <Printer size={24} className="report-icon" />
            <div>
              <h3>System PDF Report</h3>
              <p className="subtext">Generates a formatted PDF containing the current page view suitable for physical prints or documentation.</p>
            </div>
          </div>
          <button className="btn btn-primary" onClick={handlePrintPDF}>
            <Printer size={16} /> Print / Export PDF
          </button>
        </div>

        {/* Audit Results Reports */}
        {hasPermission('REPORT_VIEW') && (
          <div className="glass-panel report-box-card audit-export-box animate-fade-in">
            <div className="report-card-heading">
              <FileSpreadsheet size={24} className="report-icon" />
              <div>
                <h3>Audits Results Exporter</h3>
                <p className="subtext">Export checklists and discrepancy logs for closed or in-progress inventory audit cycles.</p>
              </div>
            </div>

            <div className="cycle-exports-list">
              {cycles.length === 0 ? (
                <p className="no-cycles-text">No active or closed audit cycles found to export.</p>
              ) : (
                cycles.map(c => (
                  <div key={c.id} className="cycle-export-row">
                    <div>
                      <strong>{c.name}</strong>
                      <p className="subtext">Completed: {new Date(c.endDate).toLocaleDateString()}</p>
                    </div>
                    <button className="btn btn-secondary btn-sm" onClick={() => handleExportAudit(c.id)}>
                      <Download size={12} /> Export CSV
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Reports;
