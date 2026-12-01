import React from 'react';
import { 
  FileText, 
  Layers, 
  HardDrive,
  FileCode2,
  Clock,
  CheckCircle2,
  AlertCircle,
  PlusCircle,
  Database,
  ArrowRight,
  ShieldCheck,
  Search,
  Printer
} from 'lucide-react';
import DonutChart from './DonutChart';

const CATEGORY_COLORS = {
  Policies: '#0e8345',
  Reports: '#0284c7',
  Manuals: '#8b5cf6',
  Forms: '#f43f5e',
  Plans: '#f59e0b',
  Others: '#64748b'
};

function parseDocSizeMb(doc) {
  if (doc.sizeBytes && doc.sizeBytes > 0) return doc.sizeBytes / (1024 * 1024);
  const str = String(doc.size || '').trim().toUpperCase();
  const num = parseFloat(str) || 0;
  if (str.includes('GB')) return num * 1024;
  if (str.includes('KB')) return num / 1024;
  return num;
}

function isDueForDisposal(doc) {
  const docYear = parseInt(doc.year, 10);
  if (!docYear) return false;
  const currentYear = new Date().getFullYear();
  if (doc.retentionStatus === '5-Year Administrative') return docYear + 5 <= currentYear;
  if (doc.retentionStatus === '10-Year Fiscal') return docYear + 10 <= currentYear;
  return false;
}

export default function DashboardView({ 
  currentUser,
  documents = [], 
  categories = [],
  studentRequests = [],
  settings = {},
  backups = [],
  onNavigate, 
  onSelectDocument 
}) {
  const isRegistrar = currentUser?.role === 'Registrar';

  // Live Registrar Metrics
  const pendingCount = studentRequests.filter((r) => r.status === 'Pending').length;
  const processingCount = studentRequests.filter((r) => r.status === 'Processing').length;
  const releasedCount = studentRequests.filter((r) => r.status === 'Released').length;

  // Live Registrar Request Distribution
  const reqTypeCounts = studentRequests.reduce((acc, r) => {
    const label = r.documentType?.includes('TOR') ? 'TOR'
      : r.documentType?.includes('Good Moral') ? 'Good Moral'
      : r.documentType?.includes('Grades') ? 'Grades Cert.'
      : 'Other Certs';
    acc[label] = (acc[label] || 0) + 1;
    return acc;
  }, {});
  const reqColors = ['#0e8345', '#0284c7', '#8b5cf6', '#f59e0b'];
  const liveRequestDistribution = Object.entries(reqTypeCounts).map(([name, count], idx) => ({
    name,
    percentage: studentRequests.length ? Math.round((count / studentRequests.length) * 100) : 0,
    color: reqColors[idx % reqColors.length]
  }));

  // Live Records Office Storage & Distribution
  const totalMb = documents.reduce((sum, d) => sum + parseDocSizeMb(d), 0);
  const quotaGb = Number(settings?.storage_quota_gb) || 50;
  const quotaMb = quotaGb * 1024;
  const storageUsedLabel = totalMb >= 1024 ? `${(totalMb / 1024).toFixed(2)} GB` : `${totalMb.toFixed(1)} MB`;
  const rawStoragePercent = quotaMb > 0 ? Math.min(100, (totalMb / quotaMb) * 100) : 0;
  const storagePercent = rawStoragePercent > 0 ? Math.max(0.5, rawStoragePercent) : 0;
  const storagePercentDisplay = rawStoragePercent < 1 ? rawStoragePercent.toFixed(2) : rawStoragePercent.toFixed(1);

  const catCounts = documents.reduce((acc, d) => {
    const cat = d.category || 'Others';
    acc[cat] = (acc[cat] || 0) + 1;
    return acc;
  }, {});
  const fallbackPalette = ['#0e8345', '#0284c7', '#8b5cf6', '#f43f5e', '#f59e0b', '#64748b'];
  const liveDocDistribution = Object.entries(catCounts).map(([name, count], idx) => ({
    name,
    percentage: documents.length ? Math.round((count / documents.length) * 100) : 0,
    color: CATEGORY_COLORS[name] || fallbackPalette[idx % fallbackPalette.length]
  }));

  const latestBackup = backups[0];
  const dueForDisposalCount = documents.filter(isDueForDisposal).length;

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Pending':
        return <span className="req-badge badge-pending"><Clock size={12} /> Pending</span>;
      case 'Processing':
        return <span className="req-badge badge-processing"><Clock size={12} /> In Review</span>;
      case 'Ready for Release':
        return <span className="req-badge badge-ready"><CheckCircle2 size={12} /> Ready</span>;
      case 'Released':
        return <span className="req-badge badge-released"><CheckCircle2 size={12} /> Released</span>;
      default:
        return <span className="req-badge">{status}</span>;
    }
  };

  const getBadgeClass = (category) => {
    switch (category?.toLowerCase()) {
      case 'reports': return 'badge-reports';
      case 'policies': return 'badge-policies';
      case 'manuals': return 'badge-manuals';
      case 'forms': return 'badge-forms';
      case 'plans': return 'badge-plans';
      default: return 'badge-others';
    }
  };

  /* =========================================================================
     1. REGISTRAR DASHBOARD (Student Document Requests Focus)
     ========================================================================= */
  if (isRegistrar) {
    return (
      <div className="page-content">
        <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 className="page-title">Registrar Requests Dashboard</h2>
            <p className="page-subtitle">
              Office of the University Registrar • Live student document processing & release center
            </p>
          </div>
          <button 
            className="btn-primary"
            onClick={() => onNavigate('requests')}
            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
          >
            <PlusCircle size={17} />
            <span>Open Request Pipeline</span>
          </button>
        </div>

        {/* 4 Registrar KPIs */}
        <div className="stat-cards-grid">
          <div className="stat-card">
            <div className="stat-icon-wrapper blue">
              <FileText size={24} />
            </div>
            <div className="stat-info">
              <div className="stat-value">{studentRequests.length}</div>
              <div className="stat-label">Total Student Requests</div>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon-wrapper yellow">
              <Clock size={24} />
            </div>
            <div className="stat-info">
              <div className="stat-value">{pendingCount}</div>
              <div className="stat-label">Pending Verification</div>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon-wrapper purple">
              <Layers size={24} />
            </div>
            <div className="stat-info">
              <div className="stat-value">{processingCount}</div>
              <div className="stat-label">In Review / Processing</div>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon-wrapper green">
              <CheckCircle2 size={24} />
            </div>
            <div className="stat-info">
              <div className="stat-value">{releasedCount}</div>
              <div className="stat-label">Released to Students</div>
            </div>
          </div>
        </div>

        {/* Main Grid: Student Requests Pipeline + Distribution */}
        <div className="dashboard-grid">
          {/* Left Column: Recent Student Requests */}
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Recent Document Requests</h3>
                <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: '#64748b' }}>
                  Latest requests filed by CHMSU students
                </p>
              </div>
              <span 
                className="card-action-link"
                onClick={() => onNavigate('requests')}
              >
                View Full Queue <ArrowRight size={14} style={{ display: 'inline', verticalAlign: 'middle' }} />
              </span>
            </div>

            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Claim ID</th>
                    <th>Student Name</th>
                    <th>Document</th>
                    <th>Date Filed</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {studentRequests.slice(0, 5).map((req) => (
                    <tr 
                      key={req.id}
                      onClick={() => onNavigate('requests')}
                      style={{ cursor: 'pointer' }}
                    >
                      <td>
                        <span className="req-id-code">{req.id}</span>
                      </td>
                      <td>
                        <div className="student-info-cell">
                          <span className="student-name">{req.studentName}</span>
                          <span className="student-id-sub">{req.program}</span>
                        </div>
                      </td>
                      <td>
                        <div className="doc-type-cell">
                          <FileText size={15} color="#0e8345" />
                          <span>{req.documentType}</span>
                        </div>
                      </td>
                      <td style={{ fontSize: '0.82rem', color: '#64748b' }}>
                        {req.dateFiled}
                      </td>
                      <td>
                        {getStatusBadge(req.status)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right Column: Request Breakdown Donut + Quick Office Actions */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div className="card">
              <div className="card-header">
                <h3 className="card-title">Requests by Document</h3>
              </div>
              <DonutChart data={liveRequestDistribution} totalLabel={String(studentRequests.length)} subLabel="Requests" />
            </div>

            {/* Quick Action Box */}
            <div className="card" style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <h4 style={{ margin: '0 0 8px', fontSize: '0.9rem', color: '#0f172a' }}>
                Registrar Quick Tools
              </h4>
              <p style={{ fontSize: '0.8rem', color: '#64748b', margin: '0 0 14px' }}>
                Need to verify university student records or print an acknowledgment slip?
              </p>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button 
                  className="btn-outline"
                  onClick={() => onNavigate('documents')}
                  style={{ flex: 1, fontSize: '0.82rem', padding: '8px' }}
                >
                  <Search size={14} style={{ display: 'inline', marginRight: '4px' }} />
                  Search Archive
                </button>
                <button 
                  className="btn-primary"
                  onClick={() => onNavigate('requests')}
                  style={{ flex: 1, fontSize: '0.82rem', padding: '8px' }}
                >
                  <PlusCircle size={14} style={{ display: 'inline', marginRight: '4px' }} />
                  New Request
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* =========================================================================
     2. RECORDS OFFICE DASHBOARD (Storage & Archiving Authority)
     ========================================================================= */
  return (
    <div className="page-content">
      <div className="page-header">
        <div>
          <h2 className="page-title">Records Storage & Archive Dashboard</h2>
          <p className="page-subtitle">
            Records Management Office • Repository storage health, document ingest, and university archives
          </p>
        </div>
      </div>

      {/* 4 Records Office KPIs */}
      <div className="stat-cards-grid">
        <div className="stat-card">
          <div className="stat-icon-wrapper green">
            <FileText size={24} />
          </div>
          <div className="stat-info">
            <div className="stat-value">{documents.length}</div>
            <div className="stat-label">Archived Documents</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon-wrapper blue">
            <Layers size={24} />
          </div>
          <div className="stat-info">
            <div className="stat-value">{categories.length}</div>
            <div className="stat-label">Active Categories</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon-wrapper purple">
            <HardDrive size={24} />
          </div>
          <div className="stat-info">
            <div className="stat-value">{storageUsedLabel}</div>
            <div className="stat-label">Storage (Quota: {quotaGb} GB)</div>
          </div>
        </div>

        <div className="stat-card">
          <div className={`stat-icon-wrapper ${latestBackup ? 'green' : 'yellow'}`}>
            <ShieldCheck size={24} />
          </div>
          <div className="stat-info">
            <div className="stat-value" style={{ fontSize: latestBackup ? '1.35rem' : '1.15rem' }}>
              {latestBackup ? 'Backed Up' : 'Pending Backup'}
            </div>
            <div className="stat-label">
              {latestBackup ? `Last: ${latestBackup.date}` : `${dueForDisposalCount} due for disposal`}
            </div>
          </div>
        </div>
      </div>

      {/* Storage Quota Progress Bar Widget */}
      <div className="card" style={{ marginBottom: '24px', padding: '18px 24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Database size={17} color="#0e8345" />
            <span style={{ fontSize: '0.88rem', fontWeight: 700, color: '#1e293b' }}>
              Institutional Repository Storage Meter
            </span>
          </div>
          <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#64748b' }}>
            {storageUsedLabel} of {quotaGb}.0 GB ({storagePercentDisplay}% Utilized)
          </span>
        </div>
        <div className="storage-meter-bar">
          <div className="storage-meter-fill" style={{ width: `${storagePercent}%` }}></div>
        </div>
      </div>

      {/* Main Dashboard Grid */}
      <div className="dashboard-grid">
        {/* Recent Ingested Documents */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Recent Ingested Records</h3>
              <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: '#64748b' }}>
                Latest policies, issuances, and memoranda archived
              </p>
            </div>
            <span 
              className="card-action-link"
              onClick={() => onNavigate('documents')}
            >
              View Repository <ArrowRight size={14} style={{ display: 'inline', verticalAlign: 'middle' }} />
            </span>
          </div>

          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Category</th>
                  <th>Date Archived</th>
                  <th>Archivist</th>
                </tr>
              </thead>
              <tbody>
                {documents.slice(0, 5).map((doc) => (
                  <tr 
                    key={doc.id}
                    style={{ cursor: 'pointer' }}
                    onClick={() => onSelectDocument(doc)}
                  >
                    <td>
                      <div className="doc-title-cell">
                        <span className="pdf-badge">
                          <FileCode2 size={16} />
                        </span>
                        <div>
                          <div className="doc-title-text">{doc.title}</div>
                          <div className="doc-meta-text">{doc.size} • {doc.type}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${getBadgeClass(doc.category)}`}>
                        {doc.category}
                      </span>
                    </td>
                    <td style={{ fontSize: '0.85rem', color: '#64748b' }}>
                      {doc.dateUploaded}
                    </td>
                    <td style={{ fontSize: '0.85rem', color: '#475569' }}>
                      {doc.uploadedBy}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Column: Storage Distribution Chart & Disaster Recovery Snapshot */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Archive by Classification</h3>
            </div>
            <DonutChart data={liveDocDistribution} totalLabel={String(documents.length)} subLabel="Documents" />
          </div>

          {/* Quick Backup Snapshot */}
          <div className="card" style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}>
            <h4 style={{ margin: '0 0 6px', fontSize: '0.9rem', color: '#0f172a' }}>
              Disaster Recovery & Snapshots
            </h4>
            <p style={{ fontSize: '0.8rem', color: '#64748b', margin: '0 0 14px' }}>
              {latestBackup
                ? `Latest full SQLite backup: ${latestBackup.date} (${latestBackup.size}).`
                : 'No server SQLite snapshot created yet. Create one in Backup & Storage.'}
            </p>
            <button 
              className="btn-outline"
              onClick={() => onNavigate('backup')}
              style={{ width: '100%', fontSize: '0.84rem', padding: '8px' }}
            >
              <Database size={15} style={{ display: 'inline', marginRight: '6px' }} />
              Open Backup & Recovery Manager
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
