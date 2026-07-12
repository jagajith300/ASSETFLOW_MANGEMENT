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
  Briefcase,
  MapPin,
  Truck,
  Settings
} from 'lucide-react';
import { Table } from '../components/Table';
import type { Column } from '../components/Table';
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
  user: { email: string; isActive: boolean; role: { name: string } };
}

const Org: React.FC = () => {
  const { hasPermission } = useAuth();
  const [activeSubTab, setActiveSubTab] = useState<'DEPTS' | 'CATS' | 'EMPS' | 'BUILDINGS' | 'VENDORS' | 'SETTINGS'>('DEPTS');

  const [departments, setDepartments] = useState<Department[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [buildings, setBuildings] = useState<any[]>([]);
  const [floors, setFloors] = useState<any[]>([]);
  const [vendors, setVendors] = useState<any[]>([]);
  const [settings, setSettings] = useState<any[]>([]);

  const [loading, setLoading] = useState(true);

  // Forms
  const [newDept, setNewDept] = useState({ name: '', status: 'ACTIVE' });
  const [newCat, setNewCat] = useState({ name: '', description: '' });
  const [empSearch, setEmpSearch] = useState('');
  const [newBuilding, setNewBuilding] = useState({ name: '', address: '' });
  const [newFloor, setNewFloor] = useState({ name: '', buildingId: '' });
  const [newVendor, setNewVendor] = useState({ name: '', contactInfo: '' });

  const handleToggleActive = async (emp: Employee) => {
    try {
      await api.put(`/org/employees/${emp.id}`, {
        isActive: !emp.user.isActive
      });
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to update employee status.');
    }
  };

  const handleResetPassword = async (emp: Employee) => {
    const newPassword = window.prompt(`Enter new password for ${emp.fullName} (min 6 characters):`);
    if (newPassword === null) return;
    if (newPassword.length < 6) {
      alert('Password must be at least 6 characters.');
      return;
    }

    try {
      await api.post(`/org/employees/${emp.id}/reset-password`, {
        newPassword
      });
      alert('Password updated successfully.');
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to reset password.');
    }
  };

  const handlePromoteUser = async (employeeId: string, newRole: string) => {
    try {
      await api.post('/auth/promote', {
        employeeId,
        newRole
      });
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to update employee role.');
    }
  };

  const employeeColumns: Column<Employee>[] = [
    {
      header: 'Code',
      accessor: (emp) => <strong>{emp.employeeCode}</strong>,
      sortable: true,
      sortKey: 'employeeCode'
    },
    {
      header: 'Full Name',
      accessor: 'fullName',
      sortable: true
    },
    {
      header: 'Designation',
      accessor: (emp) => (
        <>
          <Briefcase size={12} style={{ marginRight: '4px', display: 'inline-block', verticalAlign: 'middle' }} />
          <span style={{ verticalAlign: 'middle' }}>{emp.designation || 'Staff'}</span>
        </>
      ),
      sortable: true,
      sortKey: 'designation'
    },
    {
      header: 'Department',
      accessor: (emp) => emp.department ? emp.department.name : 'Corporate/General',
      sortable: true,
      sortKey: 'department.name'
    },
    {
      header: 'Email',
      accessor: (emp) => emp.user.email,
      sortable: true,
      sortKey: 'user.email'
    },
    {
      header: 'Role',
      accessor: (emp) => (
        <span className="badge badge-info">
          <Shield size={10} style={{ marginRight: '4px', verticalAlign: 'middle' }} /> 
          <span style={{ verticalAlign: 'middle' }}>{emp.user.role.name}</span>
        </span>
      )
    },
    {
      header: 'Status',
      accessor: (emp) => (
        <span className={`badge badge-${emp.user.isActive ? 'success' : 'danger'}`}>
          {emp.user.isActive ? 'Active' : 'Inactive'}
        </span>
      ),
      sortable: true,
      sortKey: 'user.isActive'
    },
    ...(hasPermission('ORG_MANAGE') ? [{
      header: 'Actions',
      accessor: (emp: Employee) => (
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <button 
            type="button"
            className={`btn btn-sm ${emp.user.isActive ? 'btn-danger' : 'btn-primary'}`}
            style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}
            onClick={() => handleToggleActive(emp)}
          >
            {emp.user.isActive ? 'Deactivate' : 'Activate'}
          </button>
          
          <button 
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}
            onClick={() => handleResetPassword(emp)}
          >
            Reset PW
          </button>

          {hasPermission('USER_ROLE_PROMOTION') && (
            <select
              value={emp.user.role.name}
              style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem', background: 'var(--bg-glass)', border: '1px solid var(--border-glass)', borderRadius: '4px', color: 'var(--text-primary)' }}
              onChange={(e) => handlePromoteUser(emp.id, e.target.value)}
            >
              <option value="EMPLOYEE">Employee</option>
              <option value="DEPARTMENT_HEAD">Dept Head</option>
              <option value="ASSET_MANAGER">Asset Manager</option>
              <option value="ADMIN">Admin</option>
            </select>
          )}
        </div>
      )
    }] : [])
  ];

  const fetchData = async () => {
    try {
      setLoading(true);
      const [deptRes, catRes, empRes, bldgsRes, floorsRes, vendorsRes, settingsRes] = await Promise.all([
        api.get('/org/departments'),
        api.get('/org/categories'),
        api.get('/org/employees?limit=100'),
        api.get('/org/buildings'),
        api.get('/org/floors'),
        api.get('/org/vendors'),
        api.get('/org/settings')
      ]);
      setDepartments(deptRes.data.data);
      setCategories(catRes.data.data);
      setEmployees(empRes.data.data);
      setBuildings(bldgsRes.data.data || []);
      setFloors(floorsRes.data.data || []);
      setVendors(vendorsRes.data.data || []);
      setSettings(settingsRes.data.data || []);
    } catch (err) {
      console.error('Failed to load organization settings', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateBuilding = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/org/buildings', newBuilding);
      setNewBuilding({ name: '', address: '' });
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to create building.');
    }
  };

  const handleCreateFloor = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/org/floors', newFloor);
      setNewFloor({ name: '', buildingId: '' });
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to create floor.');
    }
  };

  const handleCreateVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/org/vendors', newVendor);
      setNewVendor({ name: '', contactInfo: '' });
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to create vendor.');
    }
  };

  const handleUpdateSetting = async (key: string, value: any) => {
    try {
      await api.put('/org/settings', { key, value });
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to update system setting.');
    }
  };

  const handleDeleteBuilding = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this building?')) return;
    try {
      await api.delete(`/org/buildings/${id}`);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete building.');
    }
  };

  const handleDeleteFloor = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this floor?')) return;
    try {
      await api.delete(`/org/floors/${id}`);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete floor.');
    }
  };

  const handleDeleteVendor = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this vendor?')) return;
    try {
      await api.delete(`/org/vendors/${id}`);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete vendor.');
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
        <button className={`tab-btn ${activeSubTab === 'BUILDINGS' ? 'active' : ''}`} onClick={() => setActiveSubTab('BUILDINGS')}>
          <MapPin size={16} /> Buildings & Floors
        </button>
        <button className={`tab-btn ${activeSubTab === 'VENDORS' ? 'active' : ''}`} onClick={() => setActiveSubTab('VENDORS')}>
          <Truck size={16} /> Vendors
        </button>
        <button className={`tab-btn ${activeSubTab === 'SETTINGS' ? 'active' : ''}`} onClick={() => setActiveSubTab('SETTINGS')}>
          <Settings size={16} /> System Settings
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
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
                <h3 style={{ margin: 0 }}>Employee Directory</h3>
                <input
                  type="text"
                  className="form-input"
                  style={{ maxWidth: '300px', margin: 0 }}
                  value={empSearch}
                  onChange={(e) => setEmpSearch(e.target.value)}
                  placeholder="Search by name, code, design..."
                />
              </div>
              <Table
                data={employees.filter(emp => 
                  emp.fullName.toLowerCase().includes(empSearch.toLowerCase()) ||
                  emp.employeeCode.toLowerCase().includes(empSearch.toLowerCase()) ||
                  (emp.designation && emp.designation.toLowerCase().includes(empSearch.toLowerCase())) ||
                  emp.user.email.toLowerCase().includes(empSearch.toLowerCase())
                )}
                columns={employeeColumns}
                pageSize={10}
                rowKey={(emp) => emp.id}
                emptyMessage="No employees matched your search query."
              />
            </div>
          </div>
        )}

        {/* BUILDINGS & FLOORS TAB */}
        {activeSubTab === 'BUILDINGS' && (
          <div className="org-tab-content grid-2">
            {hasPermission('ORG_MANAGE') && (
              <div className="glass-panel org-form-box">
                <h3>Add Building</h3>
                <form onSubmit={handleCreateBuilding} style={{ marginBottom: '2rem' }}>
                  <div className="form-group">
                    <label className="form-label">Building Name *</label>
                    <input
                      type="text"
                      required
                      className="form-input"
                      value={newBuilding.name}
                      onChange={(e) => setNewBuilding(prev => ({ ...prev, name: e.target.value }))}
                      placeholder="e.g. Headquarters"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Address</label>
                    <input
                      type="text"
                      className="form-input"
                      value={newBuilding.address}
                      onChange={(e) => setNewBuilding(prev => ({ ...prev, address: e.target.value }))}
                      placeholder="e.g. 100 Main St"
                    />
                  </div>
                  <button type="submit" className="btn btn-primary">Create Building</button>
                </form>

                <h3>Add Floor</h3>
                <form onSubmit={handleCreateFloor}>
                  <div className="form-group">
                    <label className="form-label">Select Building *</label>
                    <select
                      required
                      className="form-input"
                      value={newFloor.buildingId}
                      onChange={(e) => setNewFloor(prev => ({ ...prev, buildingId: e.target.value }))}
                    >
                      <option value="">-- Select Building --</option>
                      {buildings.map(b => (
                        <option key={b.id} value={b.id}>{b.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Floor Name *</label>
                    <input
                      type="text"
                      required
                      className="form-input"
                      value={newFloor.name}
                      onChange={(e) => setNewFloor(prev => ({ ...prev, name: e.target.value }))}
                      placeholder="e.g. Floor 2"
                    />
                  </div>
                  <button type="submit" className="btn btn-primary">Create Floor</button>
                </form>
              </div>
            )}

            <div className="glass-panel org-list-box">
              <h3>Buildings & Floors Setup</h3>
              <div className="org-item-list">
                {buildings.map(b => (
                  <div key={b.id} className="org-list-item-nested" style={{ background: 'rgba(255, 255, 255, 0.01)', border: '1px solid rgba(255, 255, 255, 0.04)', borderRadius: '6px', padding: '1rem', marginBottom: '1rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.06)', paddingBottom: '0.5rem', marginBottom: '0.5rem' }}>
                      <div>
                        <h4 style={{ margin: 0 }}>{b.name}</h4>
                        <p className="subtext" style={{ margin: '0.2rem 0 0 0' }}>{b.address || 'No address'}</p>
                      </div>
                      {hasPermission('ORG_MANAGE') && (
                        <button type="button" className="delete-btn-icon" onClick={() => handleDeleteBuilding(b.id)}><Trash2 size={16} /></button>
                      )}
                    </div>
                    
                    <div style={{ paddingLeft: '1rem' }}>
                      <h5 style={{ margin: '0.5rem 0' }}>Floors:</h5>
                      {b.floors && b.floors.length > 0 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                          {b.floors.map((f: any) => (
                            <div key={f.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.85rem' }}>
                              <span>{f.name}</span>
                              {hasPermission('ORG_MANAGE') && (
                                <button type="button" className="delete-btn-icon" style={{ padding: '0.2rem' }} onClick={() => handleDeleteFloor(f.id)}><Trash2 size={12} /></button>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="subtext" style={{ fontStyle: 'italic', margin: 0 }}>No floors created yet.</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* VENDORS TAB */}
        {activeSubTab === 'VENDORS' && (
          <div className="org-tab-content grid-2">
            {hasPermission('ORG_MANAGE') && (
              <div className="glass-panel org-form-box">
                <h3>Add Vendor</h3>
                <form onSubmit={handleCreateVendor}>
                  <div className="form-group">
                    <label className="form-label">Vendor Name *</label>
                    <input
                      type="text"
                      required
                      className="form-input"
                      value={newVendor.name}
                      onChange={(e) => setNewVendor(prev => ({ ...prev, name: e.target.value }))}
                      placeholder="e.g. TechSupply Solutions"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Contact Info / Email</label>
                    <input
                      type="text"
                      className="form-input"
                      value={newVendor.contactInfo}
                      onChange={(e) => setNewVendor(prev => ({ ...prev, contactInfo: e.target.value }))}
                      placeholder="e.g. info@techsupply.com"
                    />
                  </div>
                  <button type="submit" className="btn btn-primary">Create Vendor</button>
                </form>
              </div>
            )}

            <div className="glass-panel org-list-box">
              <h3>Registered Vendors</h3>
              <div className="org-item-list">
                {vendors.map(v => (
                  <div key={v.id} className="org-list-item">
                    <div>
                      <h4>{v.name}</h4>
                      <p className="subtext">{v.contactInfo || 'No contact info'}</p>
                    </div>
                    {hasPermission('ORG_MANAGE') && (
                      <button type="button" className="delete-btn-icon" onClick={() => handleDeleteVendor(v.id)}><Trash2 size={16} /></button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* SYSTEM SETTINGS TAB */}
        {activeSubTab === 'SETTINGS' && (
          <div className="org-tab-content">
            <div className="glass-panel" style={{ padding: '2rem' }}>
              <h3>System Settings Configuration</h3>
              <p className="subtext">Configure application-wide business rules and constraint parameters.</p>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem', marginTop: '2rem' }}>
                {settings.map((setting) => (
                  <div key={setting.id} style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr 1fr', gap: '2rem', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.04)', paddingBottom: '1.5rem' }}>
                    <div>
                      <strong style={{ display: 'block', marginBottom: '0.25rem' }}>{setting.key.replace(/\./g, ' ').toUpperCase()}</strong>
                      <span className="subtext">Key identifier: <code>{setting.key}</code></span>
                    </div>
                    <div>
                      <input
                        type="text"
                        className="form-input"
                        style={{ margin: 0 }}
                        defaultValue={typeof setting.value === 'object' ? JSON.stringify(setting.value) : setting.value}
                        onBlur={(e) => {
                          let val: any = e.target.value;
                          try {
                            val = JSON.parse(e.target.value);
                          } catch {
                            // keep as string if not JSON format
                          }
                          handleUpdateSetting(setting.key, val);
                        }}
                      />
                    </div>
                    <div>
                      <span className="subtext" style={{ fontStyle: 'italic' }}>Press tab or click away to save.</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Org;
