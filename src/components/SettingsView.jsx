import React, { useState, useEffect } from 'react';
import { Save, Shield, Lock } from 'lucide-react';
import { api } from '../services/api';

export default function SettingsView({ currentUser, settings = {}, onSaveSettings, showToast }) {
  const [repoName, setRepoName] = useState(settings.repository_title || 'CHMSU Digital Repository');
  const [campus, setCampus] = useState(settings.campus || 'Talisay Main Campus');
  const [quotaLimit, setQuotaLimit] = useState(settings.storage_quota_gb || '50');
  const [autoBackup, setAutoBackup] = useState(settings.auto_backup !== 'false');
  const [publicSearch, setPublicSearch] = useState(settings.public_search === 'true');
  const [sessionTimeout, setSessionTimeout] = useState(settings.session_timeout_min || '15');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    if (settings.repository_title) setRepoName(settings.repository_title);
    if (settings.campus) setCampus(settings.campus);
    if (settings.storage_quota_gb) setQuotaLimit(settings.storage_quota_gb);
    if (settings.auto_backup !== undefined) setAutoBackup(settings.auto_backup !== 'false');
    if (settings.public_search !== undefined) setPublicSearch(settings.public_search === 'true');
    if (settings.session_timeout_min) setSessionTimeout(settings.session_timeout_min);
  }, [settings]);

  const handleSave = async (e) => {
    e.preventDefault();
    const payload = {
      repository_title: repoName.trim(),
      campus: campus.trim(),
      storage_quota_gb: quotaLimit,
      auto_backup: String(autoBackup),
      public_search: String(publicSearch),
      session_timeout_min: sessionTimeout
    };
    const res = await onSaveSettings(payload);
    if (res?.success) {
      showToast('Repository settings saved to SQLite database!');
    } else {
      showToast('Failed to save settings.');
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (!currentPassword || !newPassword) {
      showToast('Please enter your current and new password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('New passwords do not match.');
      return;
    }
    const res = await api.changePassword(currentUser?.username || 'records', currentPassword, newPassword);
    if (res.success) {
      showToast('Account password updated successfully!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } else {
      showToast(res.message || 'Could not update password.');
    }
  };

  return (
    <div className="page-content">
      <div className="page-header">
        <h2 className="page-title">Repository Settings</h2>
        <p className="page-subtitle">Configure system parameters, storage quotas, and security preferences (persisted in SQLite)</p>
      </div>

      <div style={{ display: 'grid', gap: '24px', maxWidth: '820px' }}>
        <div className="card">
          <form onSubmit={handleSave}>
            <div className="form-group">
              <label className="form-label">Repository Title</label>
              <input type="text" className="form-input" value={repoName} onChange={(e) => setRepoName(e.target.value)} />
            </div>

            <div className="form-row-2">
              <div className="form-group">
                <label className="form-label">Primary Campus Location</label>
                <input type="text" className="form-input" value={campus} onChange={(e) => setCampus(e.target.value)} />
              </div>

              <div className="form-group">
                <label className="form-label">Storage Allocated (Synced with Dashboard & Reports)</label>
                <select className="form-select" value={quotaLimit} onChange={(e) => setQuotaLimit(e.target.value)}>
                  <option value="20">20 GB Cloud Archive</option>
                  <option value="50">50 GB Campus Server</option>
                  <option value="100">100 GB Enterprise Quota</option>
                </select>
              </div>
            </div>

            <div style={{ marginTop: '20px', borderTop: '1px solid #e2e8f0', paddingTop: '20px' }}>
              <h4 style={{ fontSize: '0.95rem', fontWeight: 700, marginBottom: '14px', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Shield size={16} color="#0e8345" /> Automation & Security
              </h4>

              <div className="form-group" style={{ maxWidth: '280px', marginBottom: '16px' }}>
                <label className="form-label">Idle Session Timeout</label>
                <select className="form-select" value={sessionTimeout} onChange={(e) => setSessionTimeout(e.target.value)}>
                  <option value="15">15 Minutes (Recommended)</option>
                  <option value="30">30 Minutes</option>
                  <option value="60">60 Minutes</option>
                </select>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.88rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={autoBackup}
                    onChange={(e) => setAutoBackup(e.target.checked)}
                    style={{ accentColor: '#0f382c', width: '16px', height: '16px' }}
                  />
                  <span>Enable automated weekly incremental repository snapshots</span>
                </label>

                <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '0.88rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={publicSearch}
                    onChange={(e) => setPublicSearch(e.target.checked)}
                    style={{ accentColor: '#0f382c', width: '16px', height: '16px', marginTop: '3px' }}
                  />
                  <span>
                    Allow public search access for approved open-access publications
                    <div style={{ fontSize: '0.76rem', color: '#64748b' }}>
                      Reserved for future use — system is currently internal (Records Office ↔ Registrar only).
                    </div>
                  </span>
                </label>
              </div>
            </div>

            <div style={{ marginTop: '24px', display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn-primary">
                <Save size={16} /> Save Settings
              </button>
            </div>
          </form>
        </div>

        {/* Change Password Card */}
        <div className="card">
          <h4 style={{ fontSize: '0.95rem', fontWeight: 700, marginBottom: '14px', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Lock size={16} color="#0e8345" /> Change Account Password ({currentUser?.username || 'records'})
          </h4>
          <form onSubmit={handlePasswordChange}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
              <div className="form-group">
                <label className="form-label">Current Password</label>
                <input type="password" className="form-input" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">New Password</label>
                <input type="password" className="form-input" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Confirm Password</label>
                <input type="password" className="form-input" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn-outline">Update Password</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
