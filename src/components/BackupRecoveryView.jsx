import React, { useState, useRef } from 'react';
import { Database, Download, RefreshCw, UploadCloud, RotateCcw } from 'lucide-react';
import { api, API_BASE } from '../services/api';

export default function BackupRecoveryView({ 
  documents = [], 
  categories = [], 
  backups = [],
  onRefreshBackups,
  onRestoreState, 
  showToast 
}) {
  const [activeTab, setActiveTab] = useState('backup');
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [restoringName, setRestoringName] = useState(null);
  const [selectedRestoreFile, setSelectedRestoreFile] = useState(null);
  const [restorePayload, setRestorePayload] = useState(null);
  const fileInputRef = useRef(null);

  const handleCreateServerBackup = async () => {
    setIsBackingUp(true);
    const res = await api.createBackup();
    setIsBackingUp(false);
    if (res.success) {
      if (onRefreshBackups) await onRefreshBackups();
      showToast(`Full SQLite backup "${res.backup.name}" created on server!`);
    } else {
      showToast(res.message || 'Failed to create server backup.');
    }
  };

  const handleExportJSON = () => {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupData = {
      version: '2.0',
      institution: 'Carlos Hilado Memorial State University',
      campus: 'Talisay Main Campus',
      createdAt: new Date().toLocaleString(),
      documents,
      categories
    };
    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chmsu-repository-export-${timestamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Exported JSON copy to your computer.');
  };

  const handleRestoreServerBackup = async (name) => {
    if (!window.confirm(`Restore database from "${name}"? This will replace current live data.`)) return;
    setRestoringName(name);
    const res = await api.restoreBackup(name);
    setRestoringName(null);
    if (res.success) {
      if (onRestoreState) await onRestoreState();
      showToast(res.message || `Restored database from ${name}!`);
    } else {
      showToast(res.message || 'Failed to restore backup.');
    }
  };

  const handleRestoreFileSelected = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedRestoreFile(file);
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target.result);
        if (!parsed.documents || !Array.isArray(parsed.documents)) {
          showToast('Invalid backup file: documents array missing.');
          setRestorePayload(null);
          return;
        }
        setRestorePayload(parsed);
        showToast(`Parsed valid JSON export: ${parsed.documents.length} documents found.`);
      } catch {
        showToast('Error reading JSON backup file.');
        setRestorePayload(null);
      }
    };
    reader.readAsText(file);
  };

  const executeJsonRestore = async () => {
    if (!restorePayload) {
      showToast('Select a valid backup JSON file first.');
      return;
    }
    if (onRestoreState) await onRestoreState();
    showToast(`Verified JSON snapshot (${restorePayload.documents.length} documents).`);
    setSelectedRestoreFile(null);
    setRestorePayload(null);
  };

  return (
    <div className="page-content">
      <div className="page-header">
        <div>
          <h2 className="page-title">Backup & Recovery</h2>
          <p className="page-subtitle">Full SQLite database snapshots (documents, requests, categories, accounts, audit logs)</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs-header">
        <button className={`tab-btn ${activeTab === 'backup' ? 'active' : ''}`} onClick={() => setActiveTab('backup')}>
          Backup
        </button>
        <button className={`tab-btn ${activeTab === 'restore' ? 'active' : ''}`} onClick={() => setActiveTab('restore')}>
          Restore
        </button>
      </div>

      {activeTab === 'backup' ? (
        <div>
          <div className="backup-section-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#0f172a' }}>Create Full Database Backup</h3>
              <p style={{ fontSize: '0.85rem', color: '#64748b', marginTop: '2px' }}>
                Creates an atomic SQLite snapshot on the server containing all institutional tables
              </p>
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button className="btn-outline" onClick={handleExportJSON} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Download size={15} /> Export JSON Copy
              </button>
              <button className="btn-primary" disabled={isBackingUp} onClick={handleCreateServerBackup}>
                {isBackingUp ? (
                  <><RefreshCw size={16} className="animate-spin" /> Creating Backup...</>
                ) : (
                  'Create Backup Now'
                )}
              </button>
            </div>
          </div>

          <div className="card" style={{ padding: '0px', overflow: 'hidden' }}>
            <div style={{ padding: '20px 24px', borderBottom: '1px solid #e2e8f0' }}>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0f172a' }}>Server Backup History</h3>
            </div>

            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Snapshot File</th>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Size</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'center' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {backups.length === 0 ? (
                    <tr>
                      <td colSpan="6" style={{ textAlign: 'center', padding: '32px', color: '#64748b' }}>
                        No server backups created yet. Click <strong>Create Backup Now</strong> above to create your first full SQLite snapshot.
                      </td>
                    </tr>
                  ) : backups.map((item) => (
                    <tr key={item.id}>
                      <td style={{ fontFamily: 'monospace', fontSize: '0.8rem', color: '#0f172a' }}>{item.name}</td>
                      <td style={{ fontWeight: 500 }}>{item.date}</td>
                      <td style={{ color: '#475569' }}>{item.type}</td>
                      <td style={{ color: '#64748b' }}>{item.size}</td>
                      <td><span className="badge badge-completed">{item.status}</span></td>
                      <td>
                        <div className="table-actions" style={{ justifyContent: 'center' }}>
                          <a
                            className="action-icon-btn"
                            title="Download SQLite Backup File"
                            href={`${API_BASE}/backups/${encodeURIComponent(item.name)}/download`}
                            download={item.name}
                          >
                            <Download size={17} />
                          </a>
                          <button
                            className="action-icon-btn"
                            title="Restore from this Backup"
                            disabled={restoringName === item.name}
                            onClick={() => handleRestoreServerBackup(item.name)}
                          >
                            <RotateCcw size={16} color="#0e8345" />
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
      ) : (
        <div className="card" style={{ padding: '32px' }}>
          <div style={{ marginBottom: '24px' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0f172a', marginBottom: '6px' }}>
              Restore from Server Backup or JSON Export
            </h3>
            <p style={{ fontSize: '0.88rem', color: '#64748b' }}>
              Choose a server SQLite snapshot from the Backup tab, or verify a local JSON export file below.
            </p>
          </div>

          <input type="file" ref={fileInputRef} accept=".json" style={{ display: 'none' }} onChange={handleRestoreFileSelected} />

          <div className="dropzone-box" style={{ maxWidth: '560px', margin: '0 auto 24px' }} onClick={() => fileInputRef.current?.click()}>
            <div className="dropzone-icon"><UploadCloud size={38} /></div>
            {selectedRestoreFile ? (
              <div>
                <div style={{ fontWeight: 600, color: '#0f382c' }}>{selectedRestoreFile.name}</div>
                <div className="dropzone-subtext">
                  {restorePayload ? `${restorePayload.documents.length} documents verified` : 'Invalid file'}
                </div>
              </div>
            ) : (
              <div>
                <div className="dropzone-text">
                  Click to browse <span className="dropzone-choose-btn">JSON Export File</span>
                </div>
                <div className="dropzone-subtext">(Select a .json export file)</div>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <button
              className="btn-primary"
              disabled={!restorePayload}
              onClick={executeJsonRestore}
              style={{ opacity: restorePayload ? 1 : 0.6 }}
            >
              <RotateCcw size={16} /> Verify & Sync Repository
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
