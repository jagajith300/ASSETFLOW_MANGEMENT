import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import './Unauthorized.css';

const Unauthorized: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="error-page-container">
      <div className="error-card glass-panel animate-fade-in">
        <div className="error-icon-wrapper unauthorized">
          <ShieldAlert size={48} />
        </div>
        <h1 className="error-title">403 - Access Denied</h1>
        <p className="error-message">
          You do not have the required permissions to access this resource or page. Please contact your system administrator if you believe this is an error.
        </p>
        <button className="btn btn-primary" onClick={() => navigate('/dashboard')}>
          <ArrowLeft size={16} style={{ marginRight: '8px' }} /> Return to Dashboard
        </button>
      </div>
    </div>
  );
};

export default Unauthorized;
