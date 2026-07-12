import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Sidebar from './components/Sidebar';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Assets from './pages/Assets';
import Bookings from './pages/Bookings';
import Maintenance from './pages/Maintenance';
import Audits from './pages/Audits';
import Org from './pages/Org';
import Reports from './pages/Reports';
import Unauthorized from './pages/Unauthorized';
import NotFound from './pages/NotFound';
import Profile from './pages/Profile';

const PrivateRoute: React.FC<{ children: React.ReactNode; permission?: string }> = ({ children, permission }) => {
  const { user, loading, hasPermission } = useAuth();

  if (loading) {
    return (
      <div className="dashboard-loading">
        <span className="spinner"></span>
        <p>Loading session...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (permission && !hasPermission(permission)) {
    return (
      <div className="app-container animate-fade-in">
        <Sidebar />
        <Unauthorized />
      </div>
    );
  }

  return (
    <div className="app-container animate-fade-in">
      <Sidebar />
      {children}
    </div>
  );
};

const App: React.FC = () => {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route path="/login" element={<Login />} />
          
          <Route 
            path="/dashboard" 
            element={
              <PrivateRoute permission="DASHBOARD_VIEW">
                <Dashboard />
              </PrivateRoute>
            } 
          />
          
          <Route 
            path="/assets" 
            element={
              <PrivateRoute permission="ASSET_VIEW">
                <Assets />
              </PrivateRoute>
            } 
          />
          
          <Route 
            path="/bookings" 
            element={
              <PrivateRoute permission="BOOKING_VIEW">
                <Bookings />
              </PrivateRoute>
            } 
          />
          
          <Route 
            path="/maintenance" 
            element={
              <PrivateRoute permission="MAINT_VIEW">
                <Maintenance />
              </PrivateRoute>
            } 
          />
          
          <Route 
            path="/audits" 
            element={
              <PrivateRoute permission="AUDIT_VERIFY">
                <Audits />
              </PrivateRoute>
            } 
          />
          
          <Route 
            path="/org" 
            element={
              <PrivateRoute permission="ORG_VIEW">
                <Org />
              </PrivateRoute>
            } 
          />
          
          <Route 
            path="/reports" 
            element={
              <PrivateRoute permission="REPORT_VIEW">
                <Reports />
              </PrivateRoute>
            } 
          />
          
          <Route 
            path="/profile" 
            element={
              <PrivateRoute>
                <Profile />
              </PrivateRoute>
            } 
          />
          
          <Route path="/unauthorized" element={<Unauthorized />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
};

export default App;
