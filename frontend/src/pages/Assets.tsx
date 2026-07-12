import React, { useState, useEffect } from 'react';
import Header from '../components/Header';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import {
  Plus,
  Filter,
  Search,
  Download,
  AlertCircle,
  FileText,
  Calendar,
  Layers,
  MapPin,
  X,
  Upload
} from 'lucide-react';
import './Assets.css';

interface Asset {
  id: string;
  tag: string;
  name: string;
  status: string;
  serialNumber?: string;
  purchaseDate?: string;
  purchaseCost?: number;
  warrantyExpiry?: string;
  customFieldValues: Record<string, any>;
  category: { id: string; name: string };
  department?: { id: string; name: string };
  location?: {
    id: string;
    name: string;
    building?: { id: string; name: string } | null;
    floor?: { id: string; name: string } | null;
  } | null;
  qrCode?: { imageUrl: string };
  vendorId?: string | null;
  vendor?: { id: string; name: string } | null;
  allocations?: {
    id: string;
    employee: { fullName: string };
    allocatedAt: string;
    expectedReturnAt?: string | null;
    returnedAt?: string | null;
    status: string;
  }[];
  transferRequests?: {
    id: string;
    fromEmployee: { fullName: string };
    toEmployee: { fullName: string };
    status: string;
    createdAt: string;
  }[];
  maintenanceRequests?: {
    id: string;
    issueSummary: string;
    status: string;
    priority: string;
    createdAt: string;
  }[];
  auditResults?: {
    id: string;
    auditCycle: { name: string };
    verification: string;
    checkedAt: string;
  }[];
}

interface Category {
  id: string;
  name: string;
  customFields: {
    id: string;
    fieldName: string;
    fieldType: string;
    isRequired: boolean;
    options?: string;
  }[];
}

interface Location {
  id: string;
  name: string;
  buildingId?: string | null;
  floorId?: string | null;
}

interface Department {
  id: string;
  name: string;
}

const Assets: React.FC = () => {
  const { hasPermission } = useAuth();

  const [assets, setAssets] = useState<Asset[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [buildings, setBuildings] = useState<any[]>([]);
  const [floors, setFloors] = useState<any[]>([]);
  const [vendors, setVendors] = useState<any[]>([]);

  // Search/Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Modal toggles
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formBuildingId, setFormBuildingId] = useState('');
  const [formFloorId, setFormFloorId] = useState('');
  const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);

  // Allocation/Return/Transfer Modals State
  const [employees, setEmployees] = useState<{ id: string; fullName: string; employeeCode: string }[]>([]);
  const [isAllocateModalOpen, setIsAllocateModalOpen] = useState(false);
  const [isReturnModalOpen, setIsReturnModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [detailAsset, setDetailAsset] = useState<Asset | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [actionAsset, setActionAsset] = useState<Asset | null>(null);

  // Action Forms State
  const [allocateData, setAllocateData] = useState({
    employeeId: '',
    expectedReturnAt: '',
    note: ''
  });
  const [returnData, setReturnData] = useState({
    condition: 'GOOD',
    notes: ''
  });
  const [transferData, setTransferData] = useState({
    toEmployeeId: '',
    reason: ''
  });

  // Form State
  const [formData, setFormData] = useState({
    tag: '',
    name: '',
    categoryId: '',
    locationId: '',
    departmentId: '',
    serialNumber: '',
    purchaseDate: '',
    purchaseCost: '',
    warrantyExpiry: '',
    vendorId: '',
    customFieldValues: {} as Record<string, any>
  });

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const fetchFilters = async () => {
    try {
      const [catRes, locRes, deptRes, empRes, bldgsRes, floorsRes, vendorsRes] = await Promise.all([
        api.get('/org/categories'),
        api.get('/org/locations'),
        api.get('/org/departments'),
        api.get('/org/employees?limit=100'),
        api.get('/org/buildings'),
        api.get('/org/floors'),
        api.get('/org/vendors')
      ]);
      setCategories(catRes.data.data);
      setLocations(locRes.data.data);
      setDepartments(deptRes.data.data);
      setEmployees(empRes.data.data);
      setBuildings(bldgsRes.data.data || []);
      setFloors(floorsRes.data.data || []);
      setVendors(vendorsRes.data.data || []);
    } catch (err) {
      console.error('Failed to load filter metadata', err);
    }
  };

  const fetchAssets = async () => {
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '10',
        search,
        ...(statusFilter && { status: statusFilter }),
        ...(categoryFilter && { categoryId: categoryFilter })
      });

      const res = await api.get(`/assets?${params.toString()}`);
      setAssets(res.data.data);
      setTotalPages(res.data.meta.totalPages || 1);
    } catch (err) {
      console.error('Failed to load assets', err);
    }
  };

  useEffect(() => {
    fetchFilters();
  }, []);

  useEffect(() => {
    fetchAssets();
  }, [page, search, statusFilter, categoryFilter]);

  const handleCategoryChange = (catId: string) => {
    const selectedCat = categories.find(c => c.id === catId);
    const defaults: Record<string, any> = {};
    if (selectedCat) {
      selectedCat.customFields.forEach(f => {
        if (f.fieldType === 'BOOLEAN') {
          defaults[f.fieldName] = false;
        } else {
          defaults[f.fieldName] = '';
        }
      });
    }
    setFormData(prev => ({
      ...prev,
      categoryId: catId,
      customFieldValues: defaults
    }));
  };

  const handleCustomFieldChange = (fieldName: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      customFieldValues: {
        ...prev.customFieldValues,
        [fieldName]: value
      }
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const payload = {
      ...formData,
      purchaseCost: formData.purchaseCost ? Number(formData.purchaseCost) : null,
      purchaseDate: formData.purchaseDate || null,
      warrantyExpiry: formData.warrantyExpiry || null,
      locationId: formData.locationId || null,
      departmentId: formData.departmentId || null,
      vendorId: formData.vendorId || null
    };

    try {
      if (selectedAsset) {
        await api.put(`/assets/${selectedAsset.id}`, payload);
      } else {
        await api.post('/assets', payload);
      }
      setIsModalOpen(false);
      fetchAssets();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save asset. Check your inputs.');
    } finally {
      setLoading(false);
    }
  };

  const openDetailPanel = async (assetId: string) => {
    try {
      const res = await api.get(`/assets/${assetId}`);
      setDetailAsset(res.data.data);
      setIsDetailOpen(true);
    } catch (err) {
      alert('Failed to load asset details.');
    }
  };

  const openCreateModal = () => {
    setSelectedAsset(null);
    setFormBuildingId('');
    setFormFloorId('');
    setFormData({
      tag: '',
      name: '',
      categoryId: '',
      locationId: '',
      departmentId: '',
      serialNumber: '',
      purchaseDate: '',
      purchaseCost: '',
      warrantyExpiry: '',
      vendorId: '',
      customFieldValues: {}
    });
    setError('');
    setIsModalOpen(true);
  };

  const openEditModal = (asset: Asset) => {
    setSelectedAsset(asset);
    setFormBuildingId(asset.location?.building?.id || '');
    setFormFloorId(asset.location?.floor?.id || '');
    setFormData({
      tag: asset.tag,
      name: asset.name,
      categoryId: asset.category.id,
      locationId: asset.location?.id || '',
      departmentId: asset.department?.id || '',
      serialNumber: asset.serialNumber || '',
      purchaseDate: asset.purchaseDate ? asset.purchaseDate.split('T')[0] : '',
      purchaseCost: asset.purchaseCost ? asset.purchaseCost.toString() : '',
      warrantyExpiry: asset.warrantyExpiry ? asset.warrantyExpiry.split('T')[0] : '',
      vendorId: asset.vendorId || '',
      customFieldValues: asset.customFieldValues || {}
    });
    setError('');
    setIsModalOpen(true);
  };

  const openAllocateModal = (asset: Asset) => {
    setActionAsset(asset);
    setAllocateData({ employeeId: '', expectedReturnAt: '', note: '' });
    setError('');
    setIsAllocateModalOpen(true);
  };

  const openReturnModal = (asset: Asset) => {
    setActionAsset(asset);
    setReturnData({ condition: 'GOOD', notes: '' });
    setError('');
    setIsReturnModalOpen(true);
  };

  const openTransferModal = (asset: Asset) => {
    setActionAsset(asset);
    setTransferData({ toEmployeeId: '', reason: '' });
    setError('');
    setIsTransferModalOpen(true);
  };

  const handleAllocateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionAsset) return;
    setError('');
    setLoading(true);
    try {
      await api.post('/allocations/direct', {
        assetId: actionAsset.id,
        employeeId: allocateData.employeeId,
        expectedReturnAt: allocateData.expectedReturnAt || null,
        note: allocateData.note || null
      });
      setIsAllocateModalOpen(false);
      fetchAssets();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to allocate asset.');
    } finally {
      setLoading(false);
    }
  };

  const handleReturnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionAsset) return;
    setError('');
    setLoading(true);
    try {
      await api.post('/allocations/return', {
        assetId: actionAsset.id,
        condition: returnData.condition,
        notes: returnData.notes || null
      });
      setIsReturnModalOpen(false);
      fetchAssets();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to process return.');
    } finally {
      setLoading(false);
    }
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionAsset) return;
    setError('');
    setLoading(true);
    try {
      await api.post('/allocations/transfer', {
        assetId: actionAsset.id,
        toEmployeeId: transferData.toEmployeeId,
        reason: transferData.reason
      });
      setIsTransferModalOpen(false);
      fetchAssets();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to request transfer.');
    } finally {
      setLoading(false);
    }
  };

  const handleExport = () => {
    window.open('http://localhost:4000/api/reports/export/assets?Authorization=Bearer ' + localStorage.getItem('accessToken'));
  };

  const currentCategory = categories.find(c => c.id === formData.categoryId);

  return (
    <div className="main-content">
      <Header title="Asset Catalog" />

      {/* Toolbar */}
      <div className="toolbar glass-panel">
        <div className="toolbar-search">
          <Search size={18} className="search-icon" />
          <input
            type="text"
            placeholder="Search by tag, name, or serial number..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        </div>

        <div className="toolbar-filters">
          <div className="filter-select">
            <Filter size={14} />
            <select value={categoryFilter} onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }}>
              <option value="">All Categories</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>

          <div className="filter-select">
            <Filter size={14} />
            <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
              <option value="">All Statuses</option>
              <option value="AVAILABLE">Available</option>
              <option value="ALLOCATED">Allocated</option>
              <option value="UNDER_MAINTENANCE">Maintenance</option>
              <option value="LOST">Lost</option>
            </select>
          </div>

          {hasPermission('ASSET_EXPORT') && (
            <button className="btn btn-secondary" onClick={handleExport}>
              <Download size={16} /> Export
            </button>
          )}

          {hasPermission('ASSET_CREATE') && (
            <button className="btn btn-primary" onClick={openCreateModal}>
              <Plus size={16} /> Add Asset
            </button>
          )}
        </div>
      </div>

      {/* Asset Grid */}
      <div className="asset-grid">
        {assets.map(asset => (
          <div key={asset.id} className="glass-panel asset-card animate-fade-in">
            <div className="asset-card-header">
              <span className="asset-tag-pill">{asset.tag}</span>
              <span className={`badge badge-${
                asset.status === 'AVAILABLE' ? 'success' :
                asset.status === 'ALLOCATED' ? 'warning' :
                asset.status === 'UNDER_MAINTENANCE' ? 'danger' : 'info'
              }`}>
                {asset.status.replace('_', ' ')}
              </span>
            </div>

            <div className="asset-card-body">
              <h3 className="asset-name" onClick={() => openDetailPanel(asset.id)} style={{ cursor: 'pointer', textDecoration: 'underline' }}>{asset.name}</h3>
              <p className="asset-category-text"><Layers size={14} /> {asset.category.name}</p>

              <div className="asset-meta-items">
                {asset.location && (
                  <span className="meta-item"><MapPin size={12} /> {asset.location.name}</span>
                )}
                {asset.serialNumber && (
                  <span className="meta-item">SN: {asset.serialNumber}</span>
                )}
              </div>
            </div>

            <div className="asset-card-footer">
              {asset.qrCode?.imageUrl && (
                <img
                  src={`http://localhost:4000${asset.qrCode.imageUrl}`}
                  alt="QR Code"
                  className="asset-card-qr"
                />
              )}
              {hasPermission('ASSET_EDIT') && (
                <button className="btn btn-secondary btn-sm" onClick={() => openEditModal(asset)}>
                  Edit
                </button>
              )}
            </div>

            <div className="asset-card-actions">
              {asset.status === 'AVAILABLE' && hasPermission('ALLOCATION_CREATE') && (
                <button className="btn btn-primary btn-sm" style={{ width: '100%' }} onClick={() => openAllocateModal(asset)}>
                  Allocate Asset
                </button>
              )}
              {asset.status === 'ALLOCATED' && (
                <>
                  {hasPermission('ALLOCATION_RETURN') && (
                    <button className="btn btn-danger btn-sm" style={{ flex: 1 }} onClick={() => openReturnModal(asset)}>
                      Return
                    </button>
                  )}
                  {hasPermission('TRANSFER_CREATE') && (
                    <button className="btn btn-secondary btn-sm" style={{ flex: 1 }} onClick={() => openTransferModal(asset)}>
                      Transfer
                    </button>
                  )}
                </>
              )}
              {asset.status === 'UNDER_MAINTENANCE' && (
                <span className="badge badge-danger" style={{ width: '100%', textAlign: 'center', justifyContent: 'center' }}>In Maintenance</span>
              )}
              {asset.status === 'LOST' && (
                <span className="badge badge-warning" style={{ width: '100%', textAlign: 'center', justifyContent: 'center' }}>Reported Lost</span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="pagination">
          <button className="btn btn-secondary btn-sm" disabled={page === 1} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          <span className="page-indicator">Page {page} of {totalPages}</span>
          <button className="btn btn-secondary btn-sm" disabled={page === totalPages} onClick={() => setPage(page + 1)}>
            Next
          </button>
        </div>
      )}

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content glass-panel animate-fade-in">
            <div className="modal-header">
              <h3>{selectedAsset ? 'Edit Asset' : 'Add New Asset'}</h3>
              <button className="modal-close" onClick={() => setIsModalOpen(false)}><X size={18} /></button>
            </div>

            <form onSubmit={handleSubmit} className="modal-form">
              {error && (
                <div className="error-banner">
                  <AlertCircle size={18} />
                  <span>{error}</span>
                </div>
              )}

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Asset Tag *</label>
                  <input
                    type="text"
                    required
                    disabled={!!selectedAsset}
                    className="form-input"
                    value={formData.tag}
                    onChange={(e) => setFormData(prev => ({ ...prev, tag: e.target.value }))}
                    placeholder="IT-LAP-001"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Asset Name *</label>
                  <input
                    type="text"
                    required
                    className="form-input"
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="MacBook Pro 16"
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Category *</label>
                  <select
                    required
                    disabled={!!selectedAsset}
                    className="form-select"
                    value={formData.categoryId}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                  >
                    <option value="">Select Category</option>
                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Serial Number</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.serialNumber}
                    onChange={(e) => setFormData(prev => ({ ...prev, serialNumber: e.target.value }))}
                    placeholder="C02DX182MD6R"
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Building</label>
                  <select
                    className="form-select"
                    value={formBuildingId}
                    onChange={(e) => {
                      setFormBuildingId(e.target.value);
                      setFormFloorId('');
                      setFormData(prev => ({ ...prev, locationId: '' }));
                    }}
                  >
                    <option value="">Any Building</option>
                    {buildings.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Floor</label>
                  <select
                    className="form-select"
                    value={formFloorId}
                    onChange={(e) => {
                      setFormFloorId(e.target.value);
                      setFormData(prev => ({ ...prev, locationId: '' }));
                    }}
                  >
                    <option value="">Any Floor</option>
                    {floors
                      .filter(f => !formBuildingId || f.buildingId === formBuildingId)
                      .map(f => <option key={f.id} value={f.id}>{f.name}</option>)
                    }
                  </select>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Location / Room</label>
                  <select
                    className="form-select"
                    value={formData.locationId}
                    onChange={(e) => setFormData(prev => ({ ...prev, locationId: e.target.value }))}
                  >
                    <option value="">Unassigned</option>
                    {locations
                      .filter(l => {
                        if (formBuildingId && l.buildingId !== formBuildingId) return false;
                        if (formFloorId && l.floorId !== formFloorId) return false;
                        return true;
                      })
                      .map(l => <option key={l.id} value={l.id}>{l.name}</option>)
                    }
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Department</label>
                  <select
                    className="form-select"
                    value={formData.departmentId}
                    onChange={(e) => setFormData(prev => ({ ...prev, departmentId: e.target.value }))}
                  >
                    <option value="">Unassigned</option>
                    {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Supplier / Vendor</label>
                  <select
                    className="form-select"
                    value={formData.vendorId}
                    onChange={(e) => setFormData(prev => ({ ...prev, vendorId: e.target.value }))}
                  >
                    <option value="">None / Unknown</option>
                    {vendors.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
                  </select>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Purchase Cost ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    className="form-input"
                    value={formData.purchaseCost}
                    onChange={(e) => setFormData(prev => ({ ...prev, purchaseCost: e.target.value }))}
                    placeholder="1299.99"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Purchase Date</label>
                  <input
                    type="date"
                    className="form-input"
                    value={formData.purchaseDate}
                    onChange={(e) => setFormData(prev => ({ ...prev, purchaseDate: e.target.value }))}
                  />
                </div>
              </div>

              {/* Dynamic Category Custom Fields */}
              {currentCategory && currentCategory.customFields.length > 0 && (
                <div className="custom-fields-section">
                  <h4>Category Specific Attributes</h4>
                  <div className="form-row flex-wrap">
                    {currentCategory.customFields.map(f => {
                      const value = formData.customFieldValues[f.fieldName] ?? '';
                      return (
                        <div key={f.id} className="form-group min-w-45">
                          <label className="form-label">
                            {f.fieldName} {f.isRequired ? '*' : ''}
                          </label>
                          {f.fieldType === 'SELECT' ? (
                            <select
                              required={f.isRequired}
                              className="form-select"
                              value={value}
                              onChange={(e) => handleCustomFieldChange(f.fieldName, e.target.value)}
                            >
                              <option value="">Select option</option>
                              {JSON.parse(f.options || '[]').map((opt: string) => (
                                <option key={opt} value={opt}>{opt}</option>
                              ))}
                            </select>
                          ) : f.fieldType === 'BOOLEAN' ? (
                            <div className="checkbox-container">
                              <input
                                type="checkbox"
                                checked={!!value}
                                onChange={(e) => handleCustomFieldChange(f.fieldName, e.target.checked)}
                              />
                              <span>Yes / True</span>
                            </div>
                          ) : f.fieldType === 'DATE' ? (
                            <input
                              type="date"
                              required={f.isRequired}
                              className="form-input"
                              value={value}
                              onChange={(e) => handleCustomFieldChange(f.fieldName, e.target.value)}
                            />
                          ) : f.fieldType === 'NUMBER' ? (
                            <input
                              type="number"
                              required={f.isRequired}
                              className="form-input"
                              value={value}
                              onChange={(e) => handleCustomFieldChange(f.fieldName, e.target.value)}
                            />
                          ) : (
                            <input
                              type="text"
                              required={f.isRequired}
                              className="form-input"
                              value={value}
                              onChange={(e) => handleCustomFieldChange(f.fieldName, e.target.value)}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <button type="submit" disabled={loading} className="btn btn-primary modal-submit">
                {loading ? <span className="spinner"></span> : selectedAsset ? 'Update Asset' : 'Create Asset'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Allocate Asset Modal */}
      {isAllocateModalOpen && actionAsset && (
        <div className="modal-overlay">
          <div className="modal-content glass-panel animate-fade-in">
            <div className="modal-header">
              <h3>Allocate Asset: {actionAsset.name} ({actionAsset.tag})</h3>
              <button className="modal-close" onClick={() => setIsAllocateModalOpen(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleAllocateSubmit} className="modal-form">
              {error && (
                <div className="error-banner">
                  <AlertCircle size={18} />
                  <span>{error}</span>
                </div>
              )}
              <div className="form-group">
                <label className="form-label">Employee Assignee *</label>
                <select
                  required
                  className="form-select"
                  value={allocateData.employeeId}
                  onChange={(e) => setAllocateData(prev => ({ ...prev, employeeId: e.target.value }))}
                >
                  <option value="">Select Employee</option>
                  {employees.map(emp => (
                    <option key={emp.id} value={emp.id}>
                      {emp.fullName} ({emp.employeeCode})
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Expected Return Date</label>
                <input
                  type="date"
                  className="form-input"
                  value={allocateData.expectedReturnAt}
                  onChange={(e) => setAllocateData(prev => ({ ...prev, expectedReturnAt: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Allocation Notes</label>
                <textarea
                  className="form-textarea"
                  rows={3}
                  value={allocateData.note}
                  onChange={(e) => setAllocateData(prev => ({ ...prev, note: e.target.value }))}
                  placeholder="Additional details about the allocation assignment..."
                />
              </div>
              <button type="submit" disabled={loading} className="btn btn-primary modal-submit">
                {loading ? <span className="spinner"></span> : 'Assign Asset'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Return Asset Modal */}
      {isReturnModalOpen && actionAsset && (
        <div className="modal-overlay">
          <div className="modal-content glass-panel animate-fade-in">
            <div className="modal-header">
              <h3>Return Asset: {actionAsset.name} ({actionAsset.tag})</h3>
              <button className="modal-close" onClick={() => setIsReturnModalOpen(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleReturnSubmit} className="modal-form">
              {error && (
                <div className="error-banner">
                  <AlertCircle size={18} />
                  <span>{error}</span>
                </div>
              )}
              <div className="form-group">
                <label className="form-label">Condition *</label>
                <select
                  required
                  className="form-select"
                  value={returnData.condition}
                  onChange={(e) => setReturnData(prev => ({ ...prev, condition: e.target.value }))}
                >
                  <option value="GOOD">Good Condition</option>
                  <option value="DAMAGED">Damaged (Triggers Maintenance)</option>
                  <option value="LOST">Lost (Changes Status to Lost)</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Return Inspection Notes</label>
                <textarea
                  className="form-textarea"
                  rows={3}
                  value={returnData.notes}
                  onChange={(e) => setReturnData(prev => ({ ...prev, notes: e.target.value }))}
                  placeholder="Provide detailed remarks on the item's condition..."
                />
              </div>
              <button type="submit" disabled={loading} className="btn btn-danger modal-submit">
                {loading ? <span className="spinner"></span> : 'Process Return'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Transfer Asset Modal */}
      {isTransferModalOpen && actionAsset && (
        <div className="modal-overlay">
          <div className="modal-content glass-panel animate-fade-in">
            <div className="modal-header">
              <h3>Transfer Asset: {actionAsset.name} ({actionAsset.tag})</h3>
              <button className="modal-close" onClick={() => setIsTransferModalOpen(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleTransferSubmit} className="modal-form">
              {error && (
                <div className="error-banner">
                  <AlertCircle size={18} />
                  <span>{error}</span>
                </div>
              )}
              <div className="form-group">
                <label className="form-label">Recipient Employee *</label>
                <select
                  required
                  className="form-select"
                  value={transferData.toEmployeeId}
                  onChange={(e) => setTransferData(prev => ({ ...prev, toEmployeeId: e.target.value }))}
                >
                  <option value="">Select Recipient</option>
                  {employees.map(emp => (
                    <option key={emp.id} value={emp.id}>
                      {emp.fullName} ({emp.employeeCode})
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Reason for Transfer *</label>
                <textarea
                  required
                  className="form-textarea"
                  rows={3}
                  value={transferData.reason}
                  onChange={(e) => setTransferData(prev => ({ ...prev, reason: e.target.value }))}
                  placeholder="Explain why this asset is being transferred..."
                />
              </div>
              <button type="submit" disabled={loading} className="btn btn-primary modal-submit">
                {loading ? <span className="spinner"></span> : 'Submit Transfer Request'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Detailed Asset Modal with Timeline */}
      {isDetailOpen && detailAsset && (() => {
        const timelineEvents: { type: string; title: string; date: Date; description: string }[] = [];

        if (detailAsset.allocations) {
          detailAsset.allocations.forEach(alloc => {
            timelineEvents.push({
              type: 'Allocation',
              title: `Allocated to ${alloc.employee.fullName}`,
              date: new Date(alloc.allocatedAt),
              description: `Status: ${alloc.status}. Returned: ${alloc.returnedAt ? new Date(alloc.returnedAt).toLocaleString() : 'N/A'}`
            });
          });
        }

        if (detailAsset.transferRequests) {
          detailAsset.transferRequests.forEach(req => {
            timelineEvents.push({
              type: 'Transfer',
              title: `Transfer Requested: ${req.fromEmployee.fullName} → ${req.toEmployee.fullName}`,
              date: new Date(req.createdAt),
              description: `Status: ${req.status}`
            });
          });
        }

        if (detailAsset.maintenanceRequests) {
          detailAsset.maintenanceRequests.forEach(maint => {
            timelineEvents.push({
              type: 'Maintenance',
              title: `Maintenance: ${maint.issueSummary}`,
              date: new Date(maint.createdAt),
              description: `Priority: ${maint.priority}. Status: ${maint.status}`
            });
          });
        }

        if (detailAsset.auditResults) {
          detailAsset.auditResults.forEach(audit => {
            timelineEvents.push({
              type: 'Audit',
              title: `Audit Verified: ${audit.auditCycle.name}`,
              date: new Date(audit.checkedAt),
              description: `Result verification: ${audit.verification}`
            });
          });
        }

        // Sort by timestamp descending
        timelineEvents.sort((a, b) => b.date.getTime() - a.date.getTime());

        return (
          <div className="modal-overlay">
            <div className="modal-content glass-panel animate-fade-in" style={{ maxWidth: '900px', width: '90%' }}>
              <div className="modal-header">
                <div>
                  <span className="asset-tag-pill" style={{ marginRight: '8px' }}>{detailAsset.tag}</span>
                  <span className={`badge badge-${
                    detailAsset.status === 'AVAILABLE' ? 'success' :
                    detailAsset.status === 'ALLOCATED' ? 'warning' :
                    detailAsset.status === 'UNDER_MAINTENANCE' ? 'danger' : 'info'
                  }`}>
                    {detailAsset.status.replace('_', ' ')}
                  </span>
                  <h2 style={{ margin: '0.5rem 0 0 0' }}>{detailAsset.name}</h2>
                </div>
                <button className="modal-close" onClick={() => setIsDetailOpen(false)}><X size={18} /></button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1.25fr 1fr', gap: '2rem', marginTop: '1.5rem', maxHeight: '70vh', overflowY: 'auto', paddingRight: '0.5rem' }}>
                {/* Left Side: Metadata and QR */}
                <div>
                  <h3 style={{ borderBottom: '1px solid rgba(255,255,255,0.06)', paddingBottom: '0.5rem', marginBottom: '1rem' }}>Asset Specifications</h3>
                  <table style={{ width: '100%', fontSize: '0.9rem', borderCollapse: 'collapse' }}>
                    <tbody>
                      <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                        <td style={{ padding: '0.5rem 0', color: 'var(--text-muted)' }}>Category</td>
                        <td style={{ padding: '0.5rem 0', fontWeight: 'bold' }}>{detailAsset.category.name}</td>
                      </tr>
                      <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                        <td style={{ padding: '0.5rem 0', color: 'var(--text-muted)' }}>Serial Number</td>
                        <td style={{ padding: '0.5rem 0', fontWeight: 'bold' }}>{detailAsset.serialNumber || 'N/A'}</td>
                      </tr>
                      <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                        <td style={{ padding: '0.5rem 0', color: 'var(--text-muted)' }}>Location Hierachy</td>
                        <td style={{ padding: '0.5rem 0', fontWeight: 'bold' }}>
                          {detailAsset.location ? (
                            <>
                              {detailAsset.location.building?.name ? `${detailAsset.location.building.name} › ` : ''}
                              {detailAsset.location.floor?.name ? `${detailAsset.location.floor.name} › ` : ''}
                              {detailAsset.location.name}
                            </>
                          ) : 'Unassigned'}
                        </td>
                      </tr>
                      <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                        <td style={{ padding: '0.5rem 0', color: 'var(--text-muted)' }}>Supplier / Vendor</td>
                        <td style={{ padding: '0.5rem 0', fontWeight: 'bold' }}>{detailAsset.vendor?.name || 'Unknown'}</td>
                      </tr>
                      <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                        <td style={{ padding: '0.5rem 0', color: 'var(--text-muted)' }}>Purchase Date</td>
                        <td style={{ padding: '0.5rem 0', fontWeight: 'bold' }}>
                          {detailAsset.purchaseDate ? new Date(detailAsset.purchaseDate).toLocaleDateString() : 'N/A'}
                        </td>
                      </tr>
                      <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                        <td style={{ padding: '0.5rem 0', color: 'var(--text-muted)' }}>Purchase Cost</td>
                        <td style={{ padding: '0.5rem 0', fontWeight: 'bold' }}>
                          {detailAsset.purchaseCost ? `$${detailAsset.purchaseCost.toLocaleString()}` : 'N/A'}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  {detailAsset.qrCode?.imageUrl && (
                    <div style={{ marginTop: '2rem', textAlign: 'center', background: 'rgba(255,255,255,0.02)', padding: '1rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.04)' }}>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.5rem' }}>Asset Flow System QR Registration</span>
                      <img
                        src={`http://localhost:4000${detailAsset.qrCode.imageUrl}`}
                        alt="QR Code"
                        style={{ width: '120px', height: '120px', borderRadius: '4px' }}
                      />
                    </div>
                  )}
                </div>

                {/* Right Side: Consolidated History Timeline */}
                <div>
                  <h3 style={{ borderBottom: '1px solid rgba(255,255,255,0.06)', paddingBottom: '0.5rem', marginBottom: '1rem' }}>Lifecycle Events Timeline</h3>
                  {timelineEvents.length === 0 ? (
                    <p style={{ fontStyle: 'italic', color: 'var(--text-muted)', fontSize: '0.9rem' }}>No activity history logged for this asset.</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', borderLeft: '2px solid rgba(255,255,255,0.08)', paddingLeft: '1rem' }}>
                      {timelineEvents.map((evt, idx) => (
                        <div key={idx} style={{ position: 'relative' }}>
                          <span style={{
                            position: 'absolute',
                            left: '-1.45rem',
                            top: '0.2rem',
                            width: '8px',
                            height: '8px',
                            borderRadius: '50%',
                            background: 
                              evt.type === 'Allocation' ? '#10b981' :
                              evt.type === 'Transfer' ? '#f59e0b' :
                              evt.type === 'Maintenance' ? '#ef4444' : '#3b82f6'
                          }} style-anchor="timeline-dot" />
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{evt.date.toLocaleString()}</div>
                          <strong style={{ fontSize: '0.9rem', color: 'var(--text-primary)' }}>{evt.title}</strong>
                          <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>{evt.description}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};

export default Assets;
