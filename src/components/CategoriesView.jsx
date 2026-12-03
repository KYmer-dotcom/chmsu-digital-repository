import React, { useState } from 'react';
import { Plus, Edit2, Trash2, X, Building2, FolderKanban, Search } from 'lucide-react';

export default function CategoriesView({ 
  categories = [], 
  departments = [],
  onAddCategory, 
  onUpdateCategory,
  onDeleteCategory,
  onAddDepartment,
  onUpdateDepartment,
  onDeleteDepartment,
  onSelectCategoryFilter,
  onSelectDepartmentFilter,
  showToast 
}) {
  const [activeTab, setActiveTab] = useState('categories'); // 'categories' | 'departments'

  // Category Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catRetention, setCatRetention] = useState('5-Year Administrative');

  // Department Modal & Filter State
  const [deptSearch, setDeptSearch] = useState('');
  const [deptTypeFilter, setDeptTypeFilter] = useState('All');
  const [isDeptModalOpen, setIsDeptModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [deptCode, setDeptCode] = useState('');
  const [deptName, setDeptName] = useState('');
  const [deptType, setDeptType] = useState('Academic');

  // Category Handlers
  const openAddModal = () => {
    setEditingCategory(null);
    setCatName('');
    setCatDesc('');
    setCatRetention('5-Year Administrative');
    setIsModalOpen(true);
  };

  const openEditModal = (cat) => {
    setEditingCategory(cat);
    setCatName(cat.name);
    setCatDesc(cat.description || '');
    setCatRetention(cat.defaultRetention || '5-Year Administrative');
    setIsModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!catName.trim()) {
      showToast('Please provide a category name');
      return;
    }

    if (editingCategory) {
      await onUpdateCategory(editingCategory.id, {
        name: catName.trim(),
        description: catDesc.trim(),
        defaultRetention: catRetention
      });
      showToast(`Category "${catName.trim()}" updated in database.`);
    } else {
      await onAddCategory({
        name: catName.trim(),
        description: catDesc.trim(),
        defaultRetention: catRetention
      });
      showToast(`Category "${catName.trim()}" added to database.`);
    }
    setIsModalOpen(false);
  };

  const handleDelete = async (cat) => {
    const result = await onDeleteCategory(cat.id);
    if (result && result.ok === false) {
      showToast(result.message || `Cannot delete "${cat.name}". Reassign its documents first.`);
      return;
    }
    showToast(`Category "${cat.name}" removed.`);
  };

  // Department Handlers
  const openAddDeptModal = () => {
    setEditingDept(null);
    setDeptCode('');
    setDeptName('');
    setDeptType('Academic');
    setIsDeptModalOpen(true);
  };

  const openEditDeptModal = (dept) => {
    setEditingDept(dept);
    setDeptCode(dept.code);
    setDeptName(dept.name);
    setDeptType(dept.type);
    setIsDeptModalOpen(true);
  };

  const handleSaveDept = async (e) => {
    e.preventDefault();
    if (!deptCode.trim() || !deptName.trim()) {
      showToast('Department code and name are required.');
      return;
    }

    if (editingDept) {
      const res = await onUpdateDepartment(editingDept.code, {
        code: deptCode.trim().toUpperCase(),
        name: deptName.trim(),
        type: deptType
      });
      if (res?.success) {
        showToast(`Updated ${deptCode.trim().toUpperCase()} — "${deptName.trim()}".`);
        setIsDeptModalOpen(false);
      } else {
        showToast(res?.message || 'Could not update department.');
      }
    } else {
      const res = await onAddDepartment({
        code: deptCode.trim().toUpperCase(),
        name: deptName.trim(),
        type: deptType
      });
      if (res?.success) {
        showToast(`Added ${deptCode.trim().toUpperCase()} — "${deptName.trim()}".`);
        setIsDeptModalOpen(false);
      } else {
        showToast(res?.message || 'Could not add department (code may already exist).');
      }
    }
  };

  const handleDeleteDept = async (dept) => {
    const res = await onDeleteDepartment(dept.code);
    if (res && res.ok === false) {
      showToast(res.message || `Cannot delete "${dept.name}".`);
      return;
    }
    showToast(`Removed department "${dept.name}".`);
  };

  const filteredDepartments = departments.filter((d) => {
    if (deptTypeFilter !== 'All' && d.type !== deptTypeFilter) return false;
    if (deptSearch.trim()) {
      const q = deptSearch.toLowerCase().trim();
      return d.code.toLowerCase().includes(q) || d.name.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="page-content">
      <div className="page-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 className="page-title">Categories & Offices</h2>
          <p className="page-subtitle">Manage document classifications, NAP retention defaults, and CHMSU offices</p>
        </div>

        {activeTab === 'categories' ? (
          <button className="btn-primary" onClick={openAddModal}>
            <Plus size={18} />
            Add Category
          </button>
        ) : (
          <button className="btn-primary" onClick={openAddDeptModal}>
            <Plus size={18} />
            Add Office
          </button>
        )}
      </div>

      {/* Tabs: Categories | Departments & Offices */}
      <div className="tabs-header" style={{ marginBottom: '20px' }}>
        <button
          className={`tab-btn ${activeTab === 'categories' ? 'active' : ''}`}
          onClick={() => setActiveTab('categories')}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
        >
          <FolderKanban size={15} /> Categories ({categories.length})
        </button>
        <button
          className={`tab-btn ${activeTab === 'departments' ? 'active' : ''}`}
          onClick={() => setActiveTab('departments')}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
        >
          <Building2 size={15} /> Offices ({departments.length})
        </button>
      </div>

      {activeTab === 'categories' ? (
        <div className="card" style={{ padding: '0px', overflow: 'hidden' }}>
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Category Name</th>
                  <th>Description</th>
                  <th>Default NAP Retention</th>
                  <th>Document Count</th>
                  <th style={{ textAlign: 'center' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((cat) => (
                  <tr key={cat.id}>
                    <td style={{ fontWeight: 600, color: '#0f172a' }}>{cat.name}</td>
                    <td style={{ color: '#64748b' }}>{cat.description}</td>
                    <td>
                      <span className="badge" style={{
                        background: cat.defaultRetention === 'Permanent Archival' ? '#ecfdf5' : cat.defaultRetention === '10-Year Fiscal' ? '#fef3c7' : '#f1f5f9',
                        color: cat.defaultRetention === 'Permanent Archival' ? '#047857' : cat.defaultRetention === '10-Year Fiscal' ? '#92400e' : '#334155'
                      }}>
                        {cat.defaultRetention || '5-Year Administrative'}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        onClick={() => onSelectCategoryFilter && onSelectCategoryFilter(cat.name)}
                        title={`View ${cat.count} ${cat.name} documents`}
                        style={{
                          background: '#f8fafc',
                          border: '1px solid #e2e8f0',
                          borderRadius: '6px',
                          padding: '4px 10px',
                          fontWeight: 700,
                          color: '#0e8345',
                          cursor: 'pointer'
                        }}
                      >
                        {cat.count}
                      </button>
                    </td>
                    <td>
                      <div className="table-actions" style={{ justifyContent: 'center' }}>
                        <button className="action-icon-btn" title="Edit Category" onClick={() => openEditModal(cat)}>
                          <Edit2 size={16} />
                        </button>
                        <button
                          className="action-icon-btn delete"
                          title={cat.count > 0 ? `Cannot delete: ${cat.count} document(s) assigned` : 'Delete Category'}
                          onClick={() => handleDelete(cat)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div>
          <div className="filters-bar" style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '16px' }}>
            <div style={{ position: 'relative', minWidth: '250px' }}>
              <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input
                type="text"
                className="form-input"
                style={{ paddingLeft: '30px', width: '100%', height: '38px' }}
                placeholder="Search code or office name..."
                value={deptSearch}
                onChange={(e) => setDeptSearch(e.target.value)}
              />
            </div>
            <select className="filter-select" value={deptTypeFilter} onChange={(e) => setDeptTypeFilter(e.target.value)}>
              <option value="All">All Offices</option>
              <option value="Administrative">Administrative Offices</option>
            </select>
          </div>

          <div className="card" style={{ padding: '0px', overflow: 'hidden' }}>
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Office Name</th>
                    <th>Type</th>
                    <th>Documents</th>
                    <th style={{ textAlign: 'center' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDepartments.map((dept) => (
                    <tr key={dept.code}>
                      <td style={{ fontFamily: 'monospace', fontWeight: 700, color: '#0f382c' }}>{dept.code}</td>
                      <td style={{ fontWeight: 600, color: '#0f172a' }}>{dept.name}</td>
                      <td>
                        <span className="badge" style={{
                          background: dept.type === 'Academic' ? '#ecfdf5' : '#f1f5f9',
                          color: dept.type === 'Academic' ? '#047857' : '#334155'
                        }}>
                          {dept.type}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => onSelectDepartmentFilter && onSelectDepartmentFilter(dept.name)}
                          title={`View ${dept.count || 0} documents for ${dept.name}`}
                          style={{
                            background: '#f8fafc',
                            border: '1px solid #e2e8f0',
                            borderRadius: '6px',
                            padding: '4px 10px',
                            fontWeight: 700,
                            color: '#0e8345',
                            cursor: 'pointer'
                          }}
                        >
                          {dept.count || 0}
                        </button>
                      </td>
                      <td>
                        <div className="table-actions" style={{ justifyContent: 'center' }}>
                          <button className="action-icon-btn" title="Edit Department" onClick={() => openEditDeptModal(dept)}>
                            <Edit2 size={16} />
                          </button>
                          <button
                            className="action-icon-btn delete"
                            title={dept.count > 0 ? `Cannot delete: ${dept.count} document(s) assigned` : 'Delete Department'}
                            onClick={() => handleDeleteDept(dept)}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Add/Edit Category */}
      {isModalOpen && (
        <div className="modal-backdrop" onClick={() => setIsModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">{editingCategory ? 'Edit Category' : 'Add New Category'}</h3>
              <button className="action-icon-btn" onClick={() => setIsModalOpen(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Category Name <span className="req">*</span></label>
                  <input type="text" className="form-input" placeholder="e.g. Curricula, Accreditations" value={catName} onChange={(e) => setCatName(e.target.value)} autoFocus />
                </div>
                <div className="form-group">
                  <label className="form-label">Description</label>
                  <textarea className="form-textarea" rows={3} placeholder="Brief description of the category purpose" value={catDesc} onChange={(e) => setCatDesc(e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">Default NAP Retention Schedule</label>
                  <select className="form-select" value={catRetention} onChange={(e) => setCatRetention(e.target.value)}>
                    <option value="Permanent Archival">Permanent Archival</option>
                    <option value="10-Year Fiscal">10-Year Fiscal</option>
                    <option value="5-Year Administrative">5-Year Administrative</option>
                  </select>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-outline" onClick={() => setIsModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn-primary">{editingCategory ? 'Update Category' : 'Create Category'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add/Edit Department */}
      {isDeptModalOpen && (
        <div className="modal-backdrop" onClick={() => setIsDeptModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">{editingDept ? `Edit Office (${editingDept.code})` : 'Add Office'}</h3>
              <button className="action-icon-btn" onClick={() => setIsDeptModalOpen(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleSaveDept}>
              <div className="modal-body">
                <div className="form-row-2">
                  <div className="form-group">
                    <label className="form-label">Short Code <span className="req">*</span></label>
                    <input type="text" className="form-input" placeholder="e.g. CIT, CCS, HRMO" value={deptCode} onChange={(e) => setDeptCode(e.target.value.toUpperCase())} autoFocus required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Unit Type <span className="req">*</span></label>
                    <select className="form-select" value={deptType} onChange={(e) => setDeptType(e.target.value)}>
                      <option value="Administrative">Administrative Office</option>
                    </select>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Office Full Name <span className="req">*</span></label>
                  <input type="text" className="form-input" placeholder="e.g. Human Resource Management Office (HRMO)" value={deptName} onChange={(e) => setDeptName(e.target.value)} required />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-outline" onClick={() => setIsDeptModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn-primary">{editingDept ? 'Update Office' : 'Create Office'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
