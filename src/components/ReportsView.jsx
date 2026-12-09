import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import {
  TrendingUp,
  Download,
  Clock,
  CheckCircle2,
  FileText,
  Building2,
  HardDrive,
  ShieldCheck,
  AlertTriangle,
  Printer
} from 'lucide-react';
import DonutChart from './DonutChart';

const CATEGORY_COLORS = {
  'Travel Orders': '#d97706',
  Policies: '#0e8345',
  Memo: '#0284c7',
  Manuals: '#7c3aed'
};

function computeExactPercentages(entries, total) {
  if (!total || entries.length === 0) return [];
  const raw = entries.map(([name, count], idx) => {
    const exact = (count / total) * 100;
    const floor = Math.floor(exact);
    return { name, count, floor, rem: exact - floor, idx };
  });
  let diff = 100 - raw.reduce((s, r) => s + r.floor, 0);
  const byRem = [...raw].sort((a, b) => b.rem - a.rem);
  for (let i = 0; i < diff && i < byRem.length; i++) {
    byRem[i].floor += 1;
  }
  return raw.map((r) => ({ name: r.name, percentage: r.floor, idx: r.idx }));
}

function getCategoryBadgeClass(category) {
  switch (category?.toLowerCase()) {
    case 'travel orders': return 'badge-reports';
    case 'policies': return 'badge-policies';
    case 'manuals': return 'badge-manuals';
    case 'memo': return 'badge-forms';
    default: return 'badge-others';
  }
}

function parseDocSizeMb(doc) {
  if (doc.sizeBytes && doc.sizeBytes > 0) return doc.sizeBytes / (1024 * 1024);
  const str = String(doc.size || '').trim().toUpperCase();
  const num = parseFloat(str) || 0;
  if (str.includes('GB')) return num * 1024;
  if (str.includes('KB')) return num / 1024;
  return num;
}

function getDisposalYear(doc) {
  const docYear = parseInt(doc.year, 10);
  if (!docYear) return null;
  if (doc.retentionStatus === '5-Year Administrative') return docYear + 5;
  if (doc.retentionStatus === '10-Year Fiscal') return docYear + 10;
  return null;
}

export default function ReportsView({
  currentUser,
  studentRequests = [],
  documents = [],
  settings = {},
  showToast
}) {
  const isRegistrar = currentUser?.role === 'Registrar';
  const [selectedYear, setSelectedYear] = useState('All');

  // Registrar Metrics
  const totalRequests = studentRequests.length;
  const releasedCount = studentRequests.filter(r => r.status === 'Released').length;
  const processingCount = studentRequests.filter(r => r.status === 'Processing').length;

  const handleExportRegistrarCSV = () => {
    const headers = ["Request ID", "Student ID", "Student Name", "Degree Program", "Document Requested", "Purpose", "Date Filed", "Status", "Priority"];
    const rows = studentRequests.map(r => [
      r.id,
      r.studentId,
      `"${r.studentName}"`,
      `"${r.program}"`,
      `"${r.documentType}"`,
      `"${r.purpose}"`,
      r.dateFiled,
      r.status,
      r.priority
    ]);
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `chmsu_registrar_releasing_report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`Exported ${studentRequests.length} student request records to CSV!`);
  };

  /* =========================================================================
     1. REGISTRAR REPORTS (Live Student Credential Releasing Velocity & Demand)
     ========================================================================= */
  if (isRegistrar) {
    const progMap = studentRequests.reduce((acc, r) => {
      const p = r.program || 'Other Program';
      acc[p] = (acc[p] || 0) + 1;
      return acc;
    }, {});
    const progColors = ['#10b981', '#0284c7', '#f59e0b', '#8b5cf6', '#ec4899'];
    const programDemand = Object.entries(progMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([program, count], idx) => ({ program, count, color: progColors[idx % progColors.length] }));
    const maxProgCount = Math.max(1, ...programDemand.map(p => p.count));

    const REQ_TYPE_COLORS = {
      'TOR': '#0e8345',
      'Good Moral': '#0284c7',
      'Grades Cert.': '#8b5cf6',
      'Other Certs': '#f59e0b'
    };
    const reqTypeCounts = studentRequests.reduce((acc, r) => {
      const label = r.documentType?.includes('TOR') ? 'TOR'
        : r.documentType?.includes('Good Moral') ? 'Good Moral'
        : r.documentType?.includes('Grades') ? 'Grades Cert.'
        : 'Other Certs';
      acc[label] = (acc[label] || 0) + 1;
      return acc;
    }, {});
    const liveRequestDistribution = Object.entries(reqTypeCounts).map(([name, count]) => ({
      name,
      percentage: totalRequests ? Math.round((count / totalRequests) * 100) : 0,
      color: REQ_TYPE_COLORS[name] || '#64748b'
    }));

    return (
      <div className="page-content">
        <div className="page-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h2 className="page-title">Registrar Release Reports</h2>
            <p className="page-subtitle">
              Office of the University Registrar • Live student credential processing and release fulfillment
            </p>
          </div>

          <button
            className="btn-primary"
            onClick={handleExportRegistrarCSV}
            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
          >
            <Download size={16} /> Export Release Report
          </button>
        </div>

        <div className="stat-cards-grid" style={{ marginBottom: '24px' }}>
          <div className="stat-card">
            <div className="stat-icon-wrapper blue"><FileText size={24} /></div>
            <div className="stat-info">
              <div className="stat-value">{totalRequests}</div>
              <div className="stat-label">Total Requests Filed</div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon-wrapper green"><CheckCircle2 size={24} /></div>
            <div className="stat-info">
              <div className="stat-value">{releasedCount}</div>
              <div className="stat-label">Credentials Released</div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon-wrapper yellow"><Clock size={24} /></div>
            <div className="stat-info">
              <div className="stat-value">{processingCount}</div>
              <div className="stat-label">Under Active Review</div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon-wrapper purple"><TrendingUp size={24} /></div>
            <div className="stat-info">
              <div className="stat-value">{totalRequests ? `${Math.round((releasedCount / totalRequests) * 100)}%` : '0%'}</div>
              <div className="stat-label">Completion Rate</div>
            </div>
          </div>
        </div>

        <div className="dashboard-grid" style={{ marginBottom: '24px' }}>
          <div className="card">
            <h3 className="card-title" style={{ marginBottom: '6px' }}>Request Volume by Academic Degree Program</h3>
            <p style={{ fontSize: '0.82rem', color: '#64748b', marginBottom: '18px' }}>
              Live distribution across CHMSU degree programs
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {programDemand.map((item) => (
                <div key={item.program}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', marginBottom: '4px' }}>
                    <span style={{ fontWeight: 600, color: '#1e293b' }}>{item.program}</span>
                    <span style={{ color: '#64748b', fontWeight: 600 }}>{item.count} {item.count === 1 ? 'request' : 'requests'}</span>
                  </div>
                  <div style={{ width: '100%', height: '8px', background: '#f1f5f9', borderRadius: '4px', overflow: 'hidden' }}>
                    <div style={{ width: `${totalRequests ? Math.round((item.count / totalRequests) * 100) : 0}%`, height: '100%', background: item.color, borderRadius: '4px' }}></div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Requests by Document Type</h3>
            </div>
            <DonutChart data={liveRequestDistribution} totalLabel={String(totalRequests)} subLabel="Requests" />
          </div>
        </div>

        <div className="card" style={{ padding: '0px', overflow: 'hidden' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid #e2e8f0' }}>
            <h3 className="card-title">Recent Releasing Pipeline Records</h3>
          </div>
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Request ID</th>
                  <th>Student Name</th>
                  <th>Degree Program</th>
                  <th>Credential</th>
                  <th>Date Filed</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {studentRequests.slice(0, 6).map((req) => (
                  <tr key={req.id}>
                    <td><span className="req-id-code">{req.id}</span></td>
                    <td style={{ fontWeight: 600, color: '#0f172a' }}>{req.studentName}</td>
                    <td style={{ color: '#475569' }}>{req.program}</td>
                    <td>{req.documentType}</td>
                    <td style={{ color: '#64748b' }}>{req.dateFiled}</td>
                    <td>
                      <span className={`req-badge ${
                        req.status === 'Released' ? 'badge-released' :
                        req.status === 'Ready for Release' ? 'badge-ready' :
                        req.status === 'Pending' ? 'badge-pending' :
                        'badge-processing'
                      }`}>
                        {req.status === 'Processing' ? 'In Review' : req.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  /* =========================================================================
     2. RECORDS MANAGEMENT OFFICE REPORTS (Live Archival Holdings & Disposal)
     ========================================================================= */
  const availableYears = [...new Set(documents.map((d) => d.year).filter(Boolean))].sort().reverse();
  const filteredDocs = selectedYear === 'All' ? documents : documents.filter((d) => d.year === selectedYear);

  const handleExportReport = () => {
    const headers = [
      'Control No.',
      'Document Title',
      'Category',
      'Intended Office',
      'File Type',
      'Date Uploaded',
      'Size',
      'Uploaded By',
      'NAP Retention',
      'Confidentiality'
    ];
    const rows = filteredDocs.map((d) => ({
      'Control No.': d.referenceNo || `RMO-${d.year || '2026'}-${String(d.id).padStart(4, '0')}`,
      'Document Title': d.title,
      'Category': d.category,
      'Intended Office': d.department || 'Records Management Office',
      'File Type': d.type,
      'Date Uploaded': d.dateUploaded,
      'Size': d.size,
      'Uploaded By': d.uploadedBy || 'Records Officer',
      'NAP Retention': d.retentionStatus || '5-Year Administrative',
      'Confidentiality': d.confidentiality || 'Internal'
    }));

    const worksheet = XLSX.utils.json_to_sheet(rows, { header: headers });
    worksheet['!cols'] = headers.map((header) => {
      const maxCellLen = rows.reduce((max, row) => Math.max(max, String(row[header] ?? '').length), header.length);
      return { wch: Math.min(Math.max(maxCellLen + 4, 12), 70) };
    });
    if (rows.length > 0) {
      worksheet['!autofilter'] = {
        ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length, c: headers.length - 1 } })
      };
    }
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Archival Report');
    XLSX.writeFile(workbook, `chmsu_archival_report_${selectedYear}_${new Date().toISOString().slice(0, 10)}.xlsx`);
    showToast(`Exported ${filteredDocs.length} record(s) to Excel (.xlsx)!`);
  };

  // Group live holdings by College / Office
  const deptCounts = filteredDocs.reduce((acc, d) => {
    const dept = d.department || 'Records Management Office';
    acc[dept] = (acc[dept] || 0) + 1;
    return acc;
  }, {});
  const barColors = ['#0e8345', '#0284c7', '#7c3aed', '#d97706', '#e11d48', '#64748b'];
  const collegeHoldings = Object.entries(deptCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 7)
    .map(([name, count], idx) => ({
      name,
      count,
      color: barColors[idx % barColors.length]
    }));
  const maxDeptCount = Math.max(1, ...collegeHoldings.map(c => c.count));
  const uniqueUnitsCount = Object.keys(deptCounts).length;

  // Live Storage & NAP Audited %
  const totalMb = filteredDocs.reduce((sum, d) => sum + parseDocSizeMb(d), 0);
  const quotaGb = Number(settings?.storage_quota_gb) || 50;
  const storageUsedLabel = totalMb >= 1024 ? `${(totalMb / 1024).toFixed(2)} GB` : `${totalMb.toFixed(1)} MB`;
  const auditedCount = filteredDocs.filter(d => Boolean(d.retentionStatus)).length;
  const auditedPct = filteredDocs.length ? Math.round((auditedCount / filteredDocs.length) * 100) : 100;

  // Live Category Donut
  const catCounts = filteredDocs.reduce((acc, d) => {
    const c = d.category || 'Others';
    acc[c] = (acc[c] || 0) + 1;
    return acc;
  }, {});
  const liveDistribution = computeExactPercentages(Object.entries(catCounts), filteredDocs.length).map((item) => ({
    name: item.name,
    percentage: item.percentage,
    color: CATEGORY_COLORS[item.name] || barColors[item.idx % barColors.length]
  }));

  // Disposal Schedule (NAP RA 9470)
  const currentYear = new Date().getFullYear();
  const disposalCandidates = documents
    .map(d => ({ ...d, disposalYear: getDisposalYear(d) }))
    .filter(d => d.disposalYear !== null)
    .sort((a, b) => a.disposalYear - b.disposalYear);
  const dueNowCount = disposalCandidates.filter(d => d.disposalYear <= currentYear).length;

  return (
    <div className="page-content">
      <div className="page-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 className="page-title">Records Archival Analytics</h2>
          <p className="page-subtitle">
            Records Management Office • Live repository holdings, department indexing, and NAP RA 9470 compliance
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <select
            className="filter-select"
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            aria-label="Filter report by year"
          >
            <option value="All">All Years</option>
            {availableYears.map((yr) => (
              <option key={yr} value={yr}>{yr}</option>
            ))}
          </select>

          <button
            className="btn-primary"
            onClick={handleExportReport}
            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
          >
            <Download size={16} /> Export Report
          </button>
        </div>
      </div>

      {/* 4 Live Records Office KPIs */}
      <div className="stat-cards-grid" style={{ marginBottom: '24px' }}>
        <div className="stat-card">
          <div className="stat-icon-wrapper green"><FileText size={24} /></div>
          <div className="stat-info">
            <div className="stat-value">{filteredDocs.length}</div>
            <div className="stat-label">Total Indexed Records</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon-wrapper blue"><Building2 size={24} /></div>
          <div className="stat-info">
            <div className="stat-value">{uniqueUnitsCount} {uniqueUnitsCount === 1 ? 'Unit' : 'Units'}</div>
            <div className="stat-label">Active Submitting Offices</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon-wrapper purple"><HardDrive size={24} /></div>
          <div className="stat-info">
            <div className="stat-value">{storageUsedLabel}</div>
            <div className="stat-label">Storage (Quota: {quotaGb} GB)</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon-wrapper yellow"><ShieldCheck size={24} /></div>
          <div className="stat-info">
            <div className="stat-value">{auditedPct}%</div>
            <div className="stat-label">NAP Retention Audited</div>
          </div>
        </div>
      </div>

      {/* Main Charts Grid */}
      <div className="dashboard-grid" style={{ marginBottom: '24px' }}>
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: '6px' }}>Archival Holdings by CHMSU Office</h3>
          <p style={{ fontSize: '0.82rem', color: '#64748b', marginBottom: '18px' }}>
            Live document counts across CHMSU offices
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {collegeHoldings.length === 0 ? (
              <div style={{ color: '#64748b', fontSize: '0.85rem' }}>No records found for this year.</div>
            ) : collegeHoldings.map((item) => (
              <div key={item.name}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', marginBottom: '4px' }}>
                  <span style={{ fontWeight: 600, color: '#1e293b' }}>{item.name}</span>
                  <span style={{ color: '#64748b', fontWeight: 600 }}>{item.count} {item.count === 1 ? 'record' : 'records'}</span>
                </div>
                <div style={{ width: '100%', height: '8px', background: '#f1f5f9', borderRadius: '4px', overflow: 'hidden' }}>
                  <div style={{ width: `${(item.count / maxDeptCount) * 100}%`, height: '100%', background: item.color, borderRadius: '4px' }}></div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Archive Classification</h3>
          </div>
          <DonutChart data={liveDistribution} totalLabel={String(filteredDocs.length)} subLabel="Documents" />
        </div>
      </div>

      {/* NAP Retention & Disposal Schedule */}
      <div className="card" style={{ padding: '0px', overflow: 'hidden', marginBottom: '24px' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertTriangle size={17} color={dueNowCount > 0 ? '#d97706' : '#0e8345'} />
              NAP RA 9470 Retention & Disposal Schedule
            </h3>
            <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: '#64748b' }}>
              {dueNowCount} record(s) currently due for disposal review • Upcoming scheduled dispositions listed below
            </p>
          </div>
          <button
            className="btn-outline"
            onClick={() => {
              window.print();
              showToast('Prepared NAP Disposal Schedule for printing.');
            }}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', padding: '7px 12px' }}
          >
            <Printer size={14} /> Generate Disposal Request
          </button>
        </div>
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Control No.</th>
                <th>Document Title</th>
                <th>Retention Rule</th>
                <th>Filed Year</th>
                <th>Disposal Eligible</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {disposalCandidates.slice(0, 6).map((doc) => {
                const isDue = doc.disposalYear <= currentYear;
                return (
                  <tr key={doc.id}>
                    <td style={{ fontFamily: 'monospace', fontSize: '0.8rem', color: '#475569' }}>
                      {doc.referenceNo || `RMO-${doc.year}-${String(doc.id).padStart(4, '0')}`}
                    </td>
                    <td style={{ fontWeight: 600, color: '#0f172a' }}>{doc.title}</td>
                    <td style={{ color: '#475569' }}>{doc.retentionStatus}</td>
                    <td style={{ color: '#64748b' }}>{doc.year}</td>
                    <td style={{ fontWeight: 600, color: isDue ? '#b45309' : '#0f172a' }}>{doc.disposalYear}</td>
                    <td>
                      <span className="badge" style={{
                        background: doc.onHold ? '#fef3c7' : isDue ? '#fee2e2' : '#f1f5f9',
                        color: doc.onHold ? '#92400e' : isDue ? '#b91c1c' : '#475569'
                      }}>
                        {doc.onHold ? `On Hold (${doc.holdReason || 'Audit'})` : isDue ? 'Due for Disposal' : `Retain until ${doc.disposalYear}`}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Latest University Ingestion Log */}
      <div className="card" style={{ padding: '0px', overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid #e2e8f0' }}>
          <h3 className="card-title">Latest University Ingestion Log</h3>
        </div>
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Control No.</th>
                <th>Title</th>
                <th>Intended Office</th>
                <th>Category</th>
                <th>Date Uploaded</th>
                <th>Archivist</th>
              </tr>
            </thead>
            <tbody>
              {filteredDocs.slice(0, 6).map((doc) => (
                <tr key={doc.id}>
                  <td style={{ fontFamily: 'monospace', fontSize: '0.8rem', color: '#475569' }}>
                    {doc.referenceNo || `RMO-${doc.year}-${String(doc.id).padStart(4, '0')}`}
                  </td>
                  <td style={{ fontWeight: 600, color: '#0f172a' }}>{doc.title}</td>
                  <td style={{ color: '#475569' }}>{doc.department || 'Records Office'}</td>
                  <td>
                    <span className={`badge ${getCategoryBadgeClass(doc.category)}`} style={{ fontSize: '0.74rem' }}>
                      {doc.category}
                    </span>
                  </td>
                  <td style={{ color: '#64748b' }}>{doc.dateUploaded}</td>
                  <td style={{ color: '#334155' }}>{doc.uploadedBy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
