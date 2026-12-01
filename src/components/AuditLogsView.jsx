import React, { useState } from 'react';
import { ShieldCheck, RefreshCw, Search } from 'lucide-react';

export default function AuditLogsView({ auditLogs = [], onRefreshLogs }) {
  const [officeFilter, setOfficeFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredLogs = auditLogs.filter((log) => {
    if (officeFilter !== 'All' && !log.office?.toLowerCase().includes(officeFilter.toLowerCase())) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      return (
        log.action?.toLowerCase().includes(q) ||
        log.details?.toLowerCase().includes(q) ||
        log.office?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="page-content">
      <div className="page-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ShieldCheck size={22} color="#0e8345" /> Institutional Audit Trail
          </h2>
          <p className="page-subtitle">Immutable activity log across Records Management Office & Office of the University Registrar</p>
        </div>

        <button className="btn-outline" onClick={onRefreshLogs} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <RefreshCw size={15} /> Refresh Logs
        </button>
      </div>

      <div className="filters-bar" style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '16px' }}>
        <div style={{ position: 'relative', minWidth: '260px' }}>
          <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
          <input
            type="text"
            className="form-input"
            style={{ paddingLeft: '30px', width: '100%', height: '38px' }}
            placeholder="Search action or details..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <select className="filter-select" value={officeFilter} onChange={(e) => setOfficeFilter(e.target.value)}>
          <option value="All">All Offices</option>
          <option value="Records">Records Management Office</option>
          <option value="Registrar">Office of the Registrar</option>
        </select>
      </div>

      <div className="card" style={{ padding: '0px', overflow: 'hidden' }}>
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Office</th>
                <th>Action</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan="4" style={{ textAlign: 'center', padding: '32px', color: '#64748b' }}>
                    No audit log entries match your filter.
                  </td>
                </tr>
              ) : filteredLogs.map((log) => (
                <tr key={log.id}>
                  <td style={{ color: '#64748b', fontSize: '0.8rem', whiteSpace: 'nowrap' }}>{log.timestamp}</td>
                  <td style={{ fontWeight: 600, color: '#0f172a', whiteSpace: 'nowrap' }}>{log.office}</td>
                  <td>
                    <span className="badge" style={{ background: '#f1f5f9', color: '#0f382c', fontFamily: 'monospace', fontSize: '0.74rem' }}>
                      {log.action}
                    </span>
                  </td>
                  <td style={{ color: '#334155' }}>{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
