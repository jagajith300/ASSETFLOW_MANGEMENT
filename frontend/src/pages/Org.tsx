import React, { useState, useEffect } from 'react';
import Header from '../components/Header';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import {
  Building2,
  FolderTree,
  Users,
  Plus,
  Trash2,
  Layers,
  Shield,
  Briefcase
} from 'lucide-react';
import './Org.css';

interface Department {
  id: string;
  name: string;
  head?: { fullName: string } | null;
  status: string;
}

interface Category {
  id: string;
  name: string;
  description?: string;
}

interface Employee {
  id: string;
  employeeCode: string;
  fullName: string;
  designation?: string;
  department?: { name: string } | null;
  user: { email: string; role: { name: string } };
}

const Org: React.FC = () => {
  const { hasPermission } = useAuth();
  const [activeSubTab, setActiveSubTab] = useState<'DEPTS' | 'CATS' | 'EMPS'>('DEPTS');

  const [departments, setDepartments] = useState<Department[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);

  const [loading, setLoading] = useState(true);

  // Forms
  const [newDept, setNewDept] = useState({ name: '', status: 'ACTIVE' });
  const [newCat, setNewCat] = useState({ name: '', description: '' });

  const fetchData = async () => {
    try {
      setLoading(true);
      const [deptRes, catRes, empRes] = await Promise.all([
        api.get('/org/departments'),
        api.get('/org/categories'),
        api.get('/org/employees?limit=100')
      ]);
      setDepartments(deptRes.data.data);
      setCategories(catRes.data.data);
      setEmployees(empRes.data.data);
    } catch (err) {
      console.error('Failed to load organization settings', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreateDept = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/org/departments', newDept);
      setNewDept({ name: '', status: 'ACTIVE' });
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to create department');
    }
  };

  const handleDeleteDept = async (id: string) => {
    if (!window.confirm('Delete this department?')) return;
    try {
      await api.delete(`/org/departments/${id}`);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete department. Verify employee assignments.');
    }
  };

  const handleCreateCat = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/org/categories', newCat);
      setNewCat({ name: '', description: '' });
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to create category');
    }
  };

  const handleDeleteCat = async (id: string) => {
    if (!window.confirm('Delete this category?')) return;
    try {
      await api.delete(`/org/categories/${id}`);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete category. Check active assets.');
    }
  };

  return (
    <div className="main-content">
      <Header title="Organization Setup" />

      {/* Selector */}
      <div className="org-tabs glass-panel">
        <button className={`tab-btn ${activeSubTab === 'DEPTS' ? 'active' : ''}`} onClick={() => setActiveSubTab('DEPTS')}>
          <Building2 size={16} /> Departments
        </button>
        <button className={`tab-btn ${activeSubTab === 'CATS' ? 'active' : ''}`} onClick={() => setActiveSubTab('CATS')}>
          <Layers size={16} /> Asset Categories
        </button>
        <button className={`tab-btn ${activeSubTab === 'EMPS' ? 'active' : ''}`} onClick={() => setActiveSubTab('EMPS')}>
          <Users size={16} /> Employee Directory
        </button>
      </div>

      <div className="org-layout">
        {/* DEPARTMENTS TAB */}
        {activeSubTab === 'DEPTS' && (
          <div className="org-tab-content grid-2">
            {hasPermission('ORG_MANAGE') && (
              <div className="glass-panel org-form-box">
                <h3>Add Department</h3>
                <form onSubmit={handleCreateDept}>
                  <div className="form-group">
                    <label className="form-label">Department Name *</label>
                    <input
                      type="text"
                      required
                      className="form-input"
                      value={newDept.name}
                      onChange={(e) => setNewDept(prev => ({ ...prev, name: e.target.value }))}
                      placeholder="e.g. engineering"
                    />
                  </div>
                  <button type="submit" className="btn btn-primary">Create Department</button>
                </form>
              </div>
            )}

            <div className="glass-panel org-list-box">
              <h3>Departments</h3>
              <div className="org-item-list">
                {departments.map(d => (
                  <div key={d.id} className="org-list-item">
                    <div>
                      <h4>{d.name}</h4>
                      <p className="subtext">Status: {d.status}</p>
                    </div>
                    {hasPermission('ORG_MANAGE') && (
                      <button className="delete-btn-icon" onClick={() => handleDeleteDept(d.id)}><Trash2 size={16} /></button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* CATEGORIES TAB */}
        {activeSubTab === 'CATS' && (
          <div className="org-tab-content grid-2">
            {hasPermission('ORG_MANAGE') && (
              <div className="glass-panel org-form-box">
                <h3>Add Category</h3>
                <form onSubmit={handleCreateCat}>
                  <div className="form-group">
                    <label className="form-label">Category Name *</label>
                    <input
                      type="text"
                      required
                      className="form-input"
                      value={newCat.name}
                      onChange={(e) => setNewCat(prev => ({ ...prev, name: e.target.value }))}
                      placeholder="e.g. Laptops"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Description</label>
                    <textarea
                      className="form-textarea"
                      value={newCat.description}
                      onChange={(e) => setNewCat(prev => ({ ...prev, description: e.target.value }))}
                      placeholder="e.g. Handheld enterprise computers"
                    />
                  </div>
                  <button type="submit" className="btn btn-primary">Create Category</button>
                </form>
              </div>
            )}

            <div className="glass-panel org-list-box">
              <h3>Asset Categories</h3>
              <div className="org-item-list">
                {categories.map(c => (
                  <div key={c.id} className="org-list-item">
                    <div>
                      <h4>{c.name}</h4>
                      <p className="subtext">{c.description || 'No description'}</p>
                    </div>
                    {hasPermission('ORG_MANAGE') && (
                      <button className="delete-btn-icon" onClick={() => handleDeleteCat(c.id)}><Trash2 size={16} /></button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* EMPLOYEE DIRECTORY TAB */}
        {activeSubTab === 'EMPS' && (
          <div className="org-tab-content">
            <div className="glass-panel employee-directory-box">
              <h3>Employee Directory</h3>
              <div className="employee-table-wrapper">
                <table className="employee-table">
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>Full Name</th>
                      <th>Designation</th>
                      <th>Department</th>
                      <th>Email</th>
                      <th>Role</th>
                    </tr>
                  </thead>
                  <tbody>
                    {employees.map(emp => (
                      <tr key={emp.id}>
                        <td><strong>{emp.employeeCode}</strong></td>
                        <td>{emp.fullName}</td>
                        <td><Briefcase size={12} /> {emp.designation || 'Staff'}</td>
                        <td>{emp.department ? emp.department.name : 'Corporate/General'}</td>
                        <td>{emp.user.email}</td>
                        <td>
                          <span className="badge badge-info">
                            <Shield size={10} /> {emp.user.role.name}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Org;
