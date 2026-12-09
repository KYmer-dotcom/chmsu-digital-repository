// API Client Service connecting React frontend to Express + SQLite backend
// Full CRUD operations backed by SQLite database

export const API_BASE = 'http://localhost:5000/api';
const TOKEN_KEY = 'chmsu_auth_token';

export function getAuthToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function clearAuthToken() {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch { /* ignore */ }
}

export function getAuthFileUrl(docId, download = false) {
  const token = encodeURIComponent(getAuthToken());
  return `${API_BASE}/documents/${docId}/file?${download ? 'download=1&' : ''}token=${token}`;
}

function authFetch(url, options = {}) {
  const token = getAuthToken();
  const headers = { ...(options.headers || {}) };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return fetch(url, { ...options, headers });
}

export const api = {
  // Health Check
  async checkHealth() {
    try {
      const res = await fetch(`${API_BASE}/status`, { signal: AbortSignal.timeout(2000) });
      if (res.ok) {
        const data = await res.json();
        return { isConnected: true, data };
      }
    } catch (e) {
      // Backend not running / offline
    }
    return { isConnected: false, data: null };
  },

  // Authentication
  async login(username, password) {
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json();
      if (data.success && data.token) {
        localStorage.setItem(TOKEN_KEY, data.token);
      }
      return data;
    } catch (e) {
      return { success: false, message: 'Unable to reach authentication server.' };
    }
  },

  async changePassword(username, currentPassword, newPassword) {
    try {
      const res = await authFetch(`${API_BASE}/auth/change-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, currentPassword, newPassword })
      });
      return await res.json();
    } catch (e) {
      return { success: false, message: 'Unable to update password.' };
    }
  },

  // Departments CRUD
  async getDepartments() {
    try {
      const res = await authFetch(`${API_BASE}/departments`, { signal: AbortSignal.timeout(2000) });
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn('API getDepartments failed.');
    }
    return null;
  },

  async createDepartment(deptData) {
    try {
      const res = await authFetch(`${API_BASE}/departments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(deptData)
      });
      return await res.json();
    } catch (e) {
      return { success: false, message: 'Failed to create department.' };
    }
  },

  async updateDepartment(code, deptData) {
    try {
      const res = await authFetch(`${API_BASE}/departments/${encodeURIComponent(code)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(deptData)
      });
      return await res.json();
    } catch (e) {
      return { success: false, message: 'Failed to update department.' };
    }
  },

  async deleteDepartment(code) {
    try {
      const res = await authFetch(`${API_BASE}/departments/${encodeURIComponent(code)}`, { method: 'DELETE' });
      const data = await res.json();
      return { ok: res.ok, message: data.message };
    } catch (e) {
      return { ok: false, message: 'Failed to delete department.' };
    }
  },

  // Documents CRUD (supports FormData for real file upload OR JSON)
  async getDocuments() {
    try {
      const res = await authFetch(`${API_BASE}/documents`, { signal: AbortSignal.timeout(2000) });
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn('API getDocuments failed.');
    }
    return null;
  },

  async createDocument(docData, file = null) {
    try {
      let res;
      if (file) {
        const formData = new FormData();
        Object.entries(docData).forEach(([k, v]) => {
          if (v !== undefined && v !== null) formData.append(k, String(v));
        });
        formData.append('file', file);
        res = await authFetch(`${API_BASE}/documents`, {
          method: 'POST',
          body: formData
        });
      } else {
        res = await authFetch(`${API_BASE}/documents`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(docData)
        });
      }
      const data = await res.json();
      if (res.ok) return data.document;
      throw new Error(data.message || 'Upload failed.');
    } catch (e) {
      console.warn('API createDocument failed:', e);
      return null;
    }
  },

  async updateDocument(id, docData) {
    try {
      const res = await authFetch(`${API_BASE}/documents/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(docData)
      });
      const data = await res.json();
      if (res.ok) return { ok: true, document: data.document };
      return { ok: false, message: data.message };
    } catch (e) {
      console.warn('API updateDocument failed.');
      return { ok: false, message: 'Unable to update document.' };
    }
  },

  async deleteDocument(id) {
    try {
      const res = await authFetch(`${API_BASE}/documents/${id}`, { method: 'DELETE' });
      const data = await res.json();
      return { ok: res.ok, message: data.message };
    } catch (e) {
      console.warn('API deleteDocument failed.');
      return { ok: false, message: 'Unable to delete document.' };
    }
  },

  async verifyDocumentIntegrity(id) {
    try {
      const res = await authFetch(`${API_BASE}/documents/${id}/verify-integrity`);
      return await res.json();
    } catch (e) {
      return { success: false, message: 'Unable to verify file integrity.' };
    }
  },

  async setDocumentLock(id, isLocked) {
    try {
      const res = await authFetch(`${API_BASE}/documents/${id}/lock`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isLocked })
      });
      return await res.json();
    } catch (e) {
      return { success: false, message: 'Unable to update record lock.' };
    }
  },

  async setDocumentHold(id, onHold, holdReason = '') {
    try {
      const res = await authFetch(`${API_BASE}/documents/${id}/hold`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ onHold, holdReason })
      });
      return await res.json();
    } catch (e) {
      return { success: false, message: 'Unable to update retention hold.' };
    }
  },

  async createBatchDocuments(files, sharedMeta, titles = []) {
    try {
      const formData = new FormData();
      Object.entries(sharedMeta).forEach(([k, v]) => {
        if (v !== undefined && v !== null) formData.append(k, String(v));
      });
      formData.append('titles', JSON.stringify(titles));
      files.forEach((f) => formData.append('files', f));
      const res = await authFetch(`${API_BASE}/documents/batch`, {
        method: 'POST',
        body: formData
      });
      return await res.json();
    } catch (e) {
      return { success: false, message: 'Batch upload failed.' };
    }
  },

  async getDocumentVersions(id) {
    try {
      const res = await authFetch(`${API_BASE}/documents/${id}/versions`);
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn('API getDocumentVersions failed.');
    }
    return [];
  },

  async uploadDocumentVersion(id, file, notes, uploadedBy) {
    try {
      const formData = new FormData();
      formData.append('file', file);
      if (notes) formData.append('notes', notes);
      if (uploadedBy) formData.append('uploadedBy', uploadedBy);
      const res = await authFetch(`${API_BASE}/documents/${id}/versions`, {
        method: 'POST',
        body: formData
      });
      return await res.json();
    } catch (e) {
      return { success: false, message: 'Version upload failed.' };
    }
  },

  // Student Requests CRUD
  async getStudentRequests() {
    try {
      const res = await authFetch(`${API_BASE}/requests`, { signal: AbortSignal.timeout(2000) });
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn('API getStudentRequests failed.');
    }
    return null;
  },

  async createStudentRequest(reqData) {
    try {
      const res = await authFetch(`${API_BASE}/requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reqData)
      });
      if (res.ok) {
        const data = await res.json();
        return data.request;
      }
    } catch (e) {
      console.warn('API createStudentRequest failed.');
    }
    return null;
  },

  async updateStudentRequest(id, reqData) {
    try {
      const res = await authFetch(`${API_BASE}/requests/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reqData)
      });
      if (res.ok) {
        const data = await res.json();
        return data.request;
      }
    } catch (e) {
      console.warn('API updateStudentRequest failed.');
    }
    return null;
  },

  async updateRequestStatus(id, status, extraData = {}) {
    try {
      const res = await authFetch(`${API_BASE}/requests/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, ...extraData })
      });
      return res.ok;
    } catch (e) {
      console.warn('API updateRequestStatus failed.');
    }
    return false;
  },

  async deleteStudentRequest(id) {
    try {
      const res = await authFetch(`${API_BASE}/requests/${id}`, { method: 'DELETE' });
      return res.ok;
    } catch (e) {
      console.warn('API deleteStudentRequest failed.');
    }
    return false;
  },

  async requestFromRecords(id, recordsNote, candidateDocumentId = null) {
    try {
      const res = await authFetch(`${API_BASE}/requests/${id}/request-records`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recordsNote, candidateDocumentId })
      });
      return await res.json();
    } catch (e) {
      return { success: false, message: 'Failed to send request to Records Office.' };
    }
  },

  async fulfillRegistrarRequest(id, payload) {
    try {
      let res;
      if (payload.file) {
        const formData = new FormData();
        formData.append('file', payload.file);
        if (payload.title) formData.append('title', payload.title);
        if (payload.category) formData.append('category', payload.category);
        if (payload.department) formData.append('department', payload.department);
        if (payload.year) formData.append('year', payload.year);
        res = await authFetch(`${API_BASE}/requests/${id}/fulfill`, {
          method: 'POST',
          body: formData
        });
      } else {
        res = await authFetch(`${API_BASE}/requests/${id}/fulfill`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ documentId: payload.documentId })
        });
      }
      return await res.json();
    } catch (e) {
      return { success: false, message: 'Failed to fulfill request.' };
    }
  },

  // Categories CRUD
  async getCategories() {
    try {
      const res = await authFetch(`${API_BASE}/categories`, { signal: AbortSignal.timeout(2000) });
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn('API getCategories failed.');
    }
    return null;
  },

  async createCategory(catData) {
    try {
      const res = await authFetch(`${API_BASE}/categories`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(catData)
      });
      if (res.ok) {
        const data = await res.json();
        return data.category;
      }
    } catch (e) {
      console.warn('API createCategory failed.');
    }
    return null;
  },

  async updateCategory(id, catData) {
    try {
      const res = await authFetch(`${API_BASE}/categories/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(catData)
      });
      if (res.ok) {
        const data = await res.json();
        return data.category;
      }
    } catch (e) {
      console.warn('API updateCategory failed.');
    }
    return null;
  },

  async deleteCategory(id) {
    try {
      const res = await authFetch(`${API_BASE}/categories/${id}`, { method: 'DELETE' });
      const data = await res.json();
      return { ok: res.ok, message: data.message };
    } catch (e) {
      console.warn('API deleteCategory failed.');
      return { ok: false, message: 'Failed to delete category.' };
    }
  },

  // Accounts / User Management CRUD
  async getAccounts() {
    try {
      const res = await authFetch(`${API_BASE}/accounts`, { signal: AbortSignal.timeout(2000) });
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn('API getAccounts failed.');
    }
    return null;
  },

  async createAccount(accountData) {
    try {
      const res = await authFetch(`${API_BASE}/accounts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(accountData)
      });
      return await res.json();
    } catch (e) {
      return { success: false, message: 'Unable to create account.' };
    }
  },

  async updateAccount(id, accountData) {
    try {
      const res = await authFetch(`${API_BASE}/accounts/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(accountData)
      });
      return await res.json();
    } catch (e) {
      return { success: false, message: 'Unable to update account.' };
    }
  },

  async deleteAccount(id) {
    try {
      const res = await authFetch(`${API_BASE}/accounts/${id}`, { method: 'DELETE' });
      return res.ok;
    } catch (e) {
      console.warn('API deleteAccount failed.');
    }
    return false;
  },

  // Settings
  async getSettings() {
    try {
      const res = await authFetch(`${API_BASE}/settings`, { signal: AbortSignal.timeout(2000) });
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn('API getSettings failed.');
    }
    return null;
  },

  async saveSettings(settingsObj) {
    try {
      const res = await authFetch(`${API_BASE}/settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settingsObj)
      });
      return await res.json();
    } catch (e) {
      return { success: false, message: 'Failed to save settings.' };
    }
  },

  // Server-Side Backups
  async getBackups() {
    try {
      const res = await authFetch(`${API_BASE}/backups`, { signal: AbortSignal.timeout(2000) });
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn('API getBackups failed.');
    }
    return null;
  },

  async createBackup() {
    try {
      const res = await authFetch(`${API_BASE}/backups`, { method: 'POST' });
      return await res.json();
    } catch (e) {
      return { success: false, message: 'Failed to create server backup.' };
    }
  },

  async restoreBackup(name) {
    try {
      const res = await authFetch(`${API_BASE}/backups/${encodeURIComponent(name)}/restore`, { method: 'POST' });
      return await res.json();
    } catch (e) {
      return { success: false, message: 'Failed to restore backup.' };
    }
  },

  // Courses CRUD
  async getCourses() {
    try {
      const res = await authFetch(`${API_BASE}/courses`, { signal: AbortSignal.timeout(2000) });
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn('API getCourses failed.');
    }
    return null;
  },

  async createCourse(courseData) {
    try {
      const res = await authFetch(`${API_BASE}/courses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(courseData)
      });
      return await res.json();
    } catch (e) {
      return { success: false, message: 'Failed to create course.' };
    }
  },

  async updateCourse(origCode, courseData) {
    try {
      const res = await authFetch(`${API_BASE}/courses/${encodeURIComponent(origCode)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(courseData)
      });
      return await res.json();
    } catch (e) {
      return { success: false, message: 'Failed to update course.' };
    }
  },

  async deleteCourse(code) {
    try {
      const res = await authFetch(`${API_BASE}/courses/${encodeURIComponent(code)}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      return { ok: res.ok, ...data };
    } catch (e) {
      return { ok: false, message: 'Failed to delete course.' };
    }
  },

  // Audit Logs
  async getAuditLogs(limit = 100) {
    try {
      const res = await authFetch(`${API_BASE}/audit-logs?limit=${limit}`, { signal: AbortSignal.timeout(2000) });
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn('API getAuditLogs failed.');
    }
    return null;
  }
};
