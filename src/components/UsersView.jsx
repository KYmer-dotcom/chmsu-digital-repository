import React, { useState, useEffect } from 'react';
import { UserPlus, Shield, Trash2, Edit2, X } from 'lucide-react';
import { api } from '../services/api';

export default function UsersView({ showToast }) {
  const [usersList, setUsersList] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('Records Office');
  const [department, setDepartment] = useState('Records Management');
  const [status, setStatus] = useState('Active');

  useEffect(() => {
    loadAccounts();
  }, []);

  const loadAccounts = async () => {
    const accounts = await api.getAccounts();
    if (accounts) {
      setUsersList(accounts);
    }
  };

  const openAddModal = () => {
    setEditingUser(null);
    setUsername('');
    setPassword('');
    setName('');
    setEmail('');
    setRole('Records Office');
    setDepartment('Records Management');
    setStatus('Active');
    setIsModalOpen(true);
  };

  const openEditModal = (u) => {
    setEditingUser(u);
    setUsername(u.username);
    setPassword('');
    setName(u.name);
    setEmail(u.email);
    setRole(u.role);
    setDepartment(u.department);
    setStatus(u.status || 'Active');
    setIsModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!username.trim() || !name.trim() || !email.trim()) {
      showToast('Username, name, and email are required.');
      return;
    }

    if (editingUser) {
      const res = await api.updateAccount(editingUser.id, {
        username: username.trim(),
        password: password.trim() || undefined,
        name: name.trim(),
        email: email.trim(),
        role,
        officeName: role === 'Registrar' ? 'Registrar Office' : 'Records Office',
        department: department.trim(),
        status
      });
      if (res.success) {
        setUsersList((prev) => prev.map((x) => (x.id === editingUser.id ? res.account : x)));
        showToast(`Updated account for ${name.trim()}.`);
        setIsModalOpen(false);
      } else {
        showToast(res.message || 'Failed to update account.');
      }
    } else {
      const res = await api.createAccount({
        username: username.trim(),
        password: password.trim() || 'chmsu123',
        name: name.trim(),
        email: email.trim(),
        role,
        officeName: role === 'Registrar' ? 'Registrar Office' : 'Records Office',
        department: department.trim(),
        status
      });
      if (res.success) {
        setUsersList((prev) => [...prev, res.account]);
        showToast(`Created account for ${name.trim()}.`);
        setIsModalOpen(false);
      } else {
        showToast(res.message || 'Failed to create account.');
      }
    }
  };

  const handleDelete = async (u) => {
    const ok = await api.deleteAccount(u.id);
    if (ok) {
      setUsersList((prev) => prev.filter((x) => x.id !== u.id));
      showToast(`Removed access for ${u.name}.`);
    }
  };

  return (
    <div className="page-content">
      <div className="page-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h2 className="page-title">User Management</h2>
          <p className="page-subtitle">Configure accounts, permission tiers, and institutional access (SQLite Live)</p>
        </div>

        <button className="btn-primary" onClick={openAddModal}>
          <UserPlus size={16} /> Add User
        </button>
      </div>

      <div className="card" style={{ padding: '0px', overflow: 'hidden' }}>
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Username</th>
                <th>Institutional Email</th>
                <th>Role</th>
                <th>Department</th>
                <th>Status</th>
                <th style={{ textAlign: 'center' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {usersList.map((u) => (
                <tr key={u.id}>
                  <td style={{ fontWeight: 600 }}>{u.name}</td>
                  <td style={{ color: '#475569', fontFamily: 'monospace' }}>{u.username}</td>
                  <td style={{ color: '#0284c7' }}>{u.email}</td>
                  <td>
                    <span style={{ 
                      display: 'inline-flex', 
                      alignItems: 'center', 
                      gap: '4px', 
                      fontSize: '0.8rem', 
                      padding: '3px 8px', 
                      borderRadius: '6px',
                      background: u.role === 'Records Office' ? '#ecfdf5' : '#eff6ff',
                      color: u.role === 'Records Office' ? '#047857' : '#1d4ed8',
                      fontWeight: 600
                    }}>
                      <Shield size={13} /> {u.role}
                    </span>
                  </td>
                  <td style={{ color: '#64748b' }}>{u.department}</td>
                  <td>
                    <span className={`badge ${u.status === 'Inactive' ? 'badge-others' : 'badge-completed'}`}>
                      {u.status || 'Active'}
                    </span>
                  </td>
                  <td>
                    <div className="table-actions" style={{ justifyContent: 'center' }}>
                      <button 
                        className="action-icon-btn"
                        title="Edit User"
                        onClick={() => openEditModal(u)}
                      >
                        <Edit2 size={16} />
                      </button>
                      <button 
                        className="action-icon-btn delete"
                        title="Remove User"
                        onClick={() => handleDelete(u)}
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

      {isModalOpen && (
        <div className="modal-backdrop" onClick={() => setIsModalOpen(false)}>
          <div className="modal-card" style={{ maxWidth: '520px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">{editingUser ? 'Edit Office Account' : 'Add Office Account'}</h3>
              <button className="action-icon-btn" onClick={() => setIsModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body">
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div className="form-group">
                    <label className="form-label">Full Name *</label>
                    <input type="text" className="form-input" value={name} onChange={(e) => setName(e.target.value)} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Username *</label>
                    <input type="text" className="form-input" value={username} onChange={(e) => setUsername(e.target.value)} required />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div className="form-group">
                    <label className="form-label">Institutional Email *</label>
                    <input type="email" className="form-input" value={email} onChange={(e) => setEmail(e.target.value)} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">{editingUser ? 'New Password (optional)' : 'Password *'}</label>
                    <input type="password" className="form-input" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={editingUser ? 'Leave blank to keep' : 'chmsu123'} />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div className="form-group">
                    <label className="form-label">Office Role</label>
                    <select className="form-select" value={role} onChange={(e) => setRole(e.target.value)}>
                      <option value="Records Office">Records Office</option>
                      <option value="Registrar">Registrar</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Account Status</label>
                    <select className="form-select" value={status} onChange={(e) => setStatus(e.target.value)}>
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Department / Unit</label>
                  <input type="text" className="form-input" value={department} onChange={(e) => setDepartment(e.target.value)} />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-outline" onClick={() => setIsModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn-primary">{editingUser ? 'Save Changes' : 'Create Account'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
