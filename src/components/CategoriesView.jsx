import React, { useState } from 'react';
import { Plus, Edit2, Trash2, X } from 'lucide-react';

export default function CategoriesView({ 
  categories, 
  onAddCategory, 
  onUpdateCategory,
  onDeleteCategory,
  onSelectCategoryFilter,
  showToast 
}) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catRetention, setCatRetention] = useState('5-Year Administrative');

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

  return (
    <div className="page-content">
      <div className="page-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h2 className="page-title">Categories</h2>
          <p className="page-subtitle">Manage document classifications and default NAP retention schedules</p>
        </div>

        <button className="btn-primary" onClick={openAddModal}>
          <Plus size={18} />
          Add Category
        </button>
      </div>

      {/* Categories Table */}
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
                      <button 
                        className="action-icon-btn" 
                        title="Edit Category"
                        onClick={() => openEditModal(cat)}
                      >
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

      {/* Modal Dialog for Add/Edit Category */}
      {isModalOpen && (
        <div className="modal-backdrop" onClick={() => setIsModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">
                {editingCategory ? 'Edit Category' : 'Add New Category'}
              </h3>
              <button 
                className="action-icon-btn" 
                onClick={() => setIsModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">
                    Category Name <span className="req">*</span>
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Curricula, Accreditations"
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    autoFocus
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Description</label>
                  <textarea
                    className="form-textarea"
                    rows={3}
                    placeholder="Brief description of the category purpose"
                    value={catDesc}
                    onChange={(e) => setCatDesc(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Default NAP Retention Schedule</label>
                  <select
                    className="form-select"
                    value={catRetention}
                    onChange={(e) => setCatRetention(e.target.value)}
                  >
                    <option value="Permanent Archival">Permanent Archival</option>
                    <option value="10-Year Fiscal">10-Year Fiscal</option>
                    <option value="5-Year Administrative">5-Year Administrative</option>
                  </select>
                </div>
              </div>

              <div className="modal-footer">
                <button 
                  type="button" 
                  className="btn-outline" 
                  onClick={() => setIsModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  {editingCategory ? 'Update Category' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
