import React from 'react';
import { useNavigate } from 'react-router-dom';
import { HelpCircle, ArrowLeft } from 'lucide-react';
import './Unauthorized.css';

const NotFound: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="error-page-container">
      <div className="error-card glass-panel animate-fade-in">
        <div className="error-icon-wrapper not-found">
          <HelpCircle size={48} />
        </div>
        <h1 className="error-title">404 - Page Not Found</h1>
        <p className="error-message">
          The page you are looking for does not exist, has been removed, or is temporarily unavailable.
        </p>
        <button className="btn btn-primary" onClick={() => navigate('/dashboard')}>
          <ArrowLeft size={16} style={{ marginRight: '8px' }} /> Return to Dashboard
        </button>
      </div>
    </div>
  );
};

export default NotFound;
