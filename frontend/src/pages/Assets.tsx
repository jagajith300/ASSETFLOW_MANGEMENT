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
  location?: { id: string; name: string };
  qrCode?: { imageUrl: string };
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

  // Search/Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Modal toggles
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);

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
    customFieldValues: {} as Record<string, any>
  });

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const fetchFilters = async () => {
    try {
      const [catRes, locRes, deptRes] = await Promise.all([
        api.get('/org/categories'),
        api.get('/org/locations'),
        api.get('/org/departments')
      ]);
      setCategories(catRes.data.data);
      setLocations(locRes.data.data);
      setDepartments(deptRes.data.data);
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
      departmentId: formData.departmentId || null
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

  const openCreateModal = () => {
    setSelectedAsset(null);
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
      customFieldValues: {}
    });
    setError('');
    setIsModalOpen(true);
  };

  const openEditModal = (asset: Asset) => {
    setSelectedAsset(asset);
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
      customFieldValues: asset.customFieldValues || {}
    });
    setError('');
    setIsModalOpen(true);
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
              <h3 className="asset-name">{asset.name}</h3>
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
                  <label className="form-label">Location</label>
                  <select
                    className="form-select"
                    value={formData.locationId}
                    onChange={(e) => setFormData(prev => ({ ...prev, locationId: e.target.value }))}
                  >
                    <option value="">Unassigned</option>
                    {locations.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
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
    </div>
  );
};

export default Assets;
