import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { UserPlus, LogIn, AlertCircle } from 'lucide-react';
import './Login.css';

const Login: React.FC = () => {
  const { login, signup } = useAuth();
  const navigate = useNavigate();

  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  
  useEffect(() => {
    const savedEmail = localStorage.getItem('remembered_email');
    if (savedEmail) {
      setEmail(savedEmail);
      setRememberMe(true);
    }
  }, []);

  // Signup extra fields
  const [fullName, setFullName] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [designation, setDesignation] = useState('');
  const [phone, setPhone] = useState('');

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const getAuthErrorMessage = (err: any): string => {
    const backendMessage = err.response?.data?.error?.message || err.response?.data?.message;
    const backendFields = err.response?.data?.error?.fields;

    if (backendFields && typeof backendFields === 'object') {
      const fieldMessages = Object.entries(backendFields)
        .map(([field, message]) => `${field}: ${message}`)
        .join('\n');

      return backendMessage ? `${backendMessage}\n${fieldMessages}` : fieldMessages;
    }

    return backendMessage || 'An error occurred during authentication. Please check your credentials.';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isLogin) {
        if (rememberMe) {
          localStorage.setItem('remembered_email', email);
        } else {
          localStorage.removeItem('remembered_email');
        }
        await login(email, password);
      } else {
        await signup({
          email,
          password,
          fullName,
          employeeCode,
          designation: designation || undefined,
          phone: phone || undefined
        });
      }
      navigate('/dashboard');
    } catch (err: any) {
      console.error(err);
      setError(getAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-brand-panel">
        <div className="login-brand-overlay"></div>
        <div className="login-brand-content">
          <div className="login-logo">AF</div>
          <h1 className="title-gradient">AssetFlow</h1>
          <p>Enterprise Asset & Resource Management System</p>
          <div className="brand-features">
            <div className="feature-badge">⚡ Real-time Visibility</div>
            <div className="feature-badge">🔒 Role-based Security</div>
            <div className="feature-badge">📊 Lifecycle Ledger</div>
          </div>
        </div>
      </div>

      <div className="login-form-panel">
        <div className="login-form-card glass-panel animate-fade-in">
          <h2>{isLogin ? 'Sign In to Platform' : 'Create Employee Account'}</h2>
          <p className="subtext">
            {isLogin 
              ? 'Enter your credentials to access your dashboard' 
              : 'Register your details to get started with AssetFlow'}
          </p>

          {error && (
            <div className="error-banner">
              <AlertCircle size={18} />
              <span style={{ whiteSpace: 'pre-line' }}>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="login-form">
            {!isLogin && (
              <>
                <div className="form-group">
                  <label className="form-label">Full Name *</label>
                  <input
                    type="text"
                    required
                    className="form-input"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="John Doe"
                  />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Employee Code *</label>
                    <input
                      type="text"
                      required
                      className="form-input"
                      value={employeeCode}
                      onChange={(e) => setEmployeeCode(e.target.value)}
                      placeholder="EMP001"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Designation</label>
                    <input
                      type="text"
                      className="form-input"
                      value={designation}
                      onChange={(e) => setDesignation(e.target.value)}
                      placeholder="Software Engineer"
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Phone Number</label>
                  <input
                    type="text"
                    className="form-input"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 (555) 019-2834"
                  />
                </div>
              </>
            )}

            <div className="form-group">
              <label className="form-label">Email Address *</label>
              <input
                type="email"
                required
                className="form-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Password *</label>
              <input
                type="password"
                required
                className="form-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>

            {isLogin && (
              <div className="remember-me-container" style={{ display: 'flex', alignItems: 'center', marginBottom: '1.25rem' }}>
                <input
                  type="checkbox"
                  id="rememberMe"
                  style={{ marginRight: '0.5rem', width: 'auto', cursor: 'pointer' }}
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                <label htmlFor="rememberMe" style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', cursor: 'pointer', userSelect: 'none' }}>
                  Remember Me
                </label>
              </div>
            )}

            <button type="submit" disabled={loading} className="btn btn-primary login-btn">
              {loading ? (
                <span className="spinner"></span>
              ) : isLogin ? (
                <>
                  <LogIn size={18} /> Sign In
                </>
              ) : (
                <>
                  <UserPlus size={18} /> Register Account
                </>
              )}
            </button>
          </form>

          <div className="login-toggle">
            {isLogin ? (
              <p>
                New employee?{' '}
                <span className="toggle-link" onClick={() => { setIsLogin(false); setError(''); }}>
                  Register here
                </span>
              </p>
            ) : (
              <p>
                Already have an account?{' '}
                <span className="toggle-link" onClick={() => { setIsLogin(true); setError(''); }}>
                  Sign in instead
                </span>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
