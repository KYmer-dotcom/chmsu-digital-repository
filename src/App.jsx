import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import LoginView from './components/LoginView';
import DashboardView from './components/DashboardView';
import DocumentsView from './components/DocumentsView';
import UploadWizardView from './components/UploadWizardView';
import SearchResultsView from './components/SearchResultsView';
import CategoriesView from './components/CategoriesView';
import BackupRecoveryView from './components/BackupRecoveryView';
import UserGuideView from './components/UserGuideView';
import ReportsView from './components/ReportsView';
import UsersView from './components/UsersView';
import SettingsView from './components/SettingsView';
import AuditLogsView from './components/AuditLogsView';
import DocumentModal from './components/DocumentModal';
import StudentRequestsView from './components/StudentRequestsView';
import RegistrarRequestsView from './components/RegistrarRequestsView';
import { CheckCircle2 } from 'lucide-react';
import { api, getAuthToken, clearAuthToken } from './services/api';

function getSavedSessionUser() {
  try {
    const token = getAuthToken();
    if (!token) return null;
    const raw = localStorage.getItem('chmsu_current_session');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [currentUser, setCurrentUser] = useState(() => getSavedSessionUser());
  const [isAuthenticated, setIsAuthenticated] = useState(() => Boolean(getSavedSessionUser()));
  const [currentView, setCurrentView] = useState(() => sessionStorage.getItem('chmsu_current_view') || 'dashboard');

  useEffect(() => {
    try {
      sessionStorage.setItem('chmsu_current_view', currentView);
    } catch { /* ignore */ }
  }, [currentView]);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [docCategoryFilter, setDocCategoryFilter] = useState('All');
  const [docDepartmentFilter, setDocDepartmentFilter] = useState('All');
  const [isDbConnected, setIsDbConnected] = useState(false);

  // Live Database State (loaded from SQLite via Express REST API)
  const [documents, setDocuments] = useState([]);
  const [categories, setCategories] = useState([]);
  const [studentRequests, setStudentRequests] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [settings, setSettings] = useState({});
  const [backups, setBackups] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [selectedDocForModal, setSelectedDocForModal] = useState(null);

  const refreshAuditLogs = async () => {
    const logs = await api.getAuditLogs(100);
    if (logs) setAuditLogs(logs);
  };

  const refreshBackups = async () => {
    const bks = await api.getBackups();
    if (bks) setBackups(bks);
  };

  const refreshAllFromDatabase = async () => {
    const health = await api.checkHealth();
    if (health.isConnected) {
      setIsDbConnected(true);
      const [dbDocs, dbReqs, dbCats, dbDepts, dbCourses, dbSettings, dbBackups, dbLogs] = await Promise.all([
        api.getDocuments(),
        api.getStudentRequests(),
        api.getCategories(),
        api.getDepartments(),
        api.getCourses(),
        api.getSettings(),
        api.getBackups(),
        api.getAuditLogs(100)
      ]);
      if (dbDocs) setDocuments(dbDocs);
      if (dbReqs) setStudentRequests(dbReqs);
      if (dbCats) setCategories(dbCats);
      if (dbDepts) setDepartments(dbDepts);
      if (dbCourses) setCourses(dbCourses);
      if (dbSettings) setSettings(dbSettings);
      if (dbBackups) setBackups(dbBackups);
      if (dbLogs) setAuditLogs(dbLogs);
    } else {
      setIsDbConnected(false);
    }
  };

  // SQLite Database Health Check and Sync on Mount
  useEffect(() => {
    let isMounted = true;
    async function syncWithSQLiteDatabase() {
      const health = await api.checkHealth();
      if (health.isConnected && isMounted) {
        setIsDbConnected(true);
        const [dbDocs, dbReqs, dbCats, dbDepts, dbCourses, dbSettings, dbBackups, dbLogs] = await Promise.all([
          api.getDocuments(),
          api.getStudentRequests(),
          api.getCategories(),
          api.getDepartments(),
          api.getCourses(),
          api.getSettings(),
          api.getBackups(),
          api.getAuditLogs(100)
        ]);
        if (dbDocs && isMounted) setDocuments(dbDocs);
        if (dbReqs && isMounted) setStudentRequests(dbReqs);
        if (dbCats && isMounted) setCategories(dbCats);
        if (dbDepts && isMounted) setDepartments(dbDepts);
        if (dbCourses && isMounted) setCourses(dbCourses);
        if (dbSettings && isMounted) setSettings(dbSettings);
        if (dbBackups && isMounted) setBackups(dbBackups);
        if (dbLogs && isMounted) setAuditLogs(dbLogs);
      }
    }
    syncWithSQLiteDatabase();
    return () => { isMounted = false; };
  }, []);

  const handleUpdateRequestStatus = async (id, newStatus, extraData = {}) => {
    const ok = await api.updateRequestStatus(id, newStatus, extraData);
    if (ok) {
      setStudentRequests((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status: newStatus, ...extraData } : r))
      );
      refreshAuditLogs();
    }
  };

  const handleAddRequest = async (newReq) => {
    const created = await api.createStudentRequest(newReq);
    if (created) {
      setStudentRequests((prev) => [created, ...prev]);
      refreshAuditLogs();
    }
  };

  const handleUpdateRequest = async (id, updatedReq) => {
    const saved = await api.updateStudentRequest(id, updatedReq);
    if (saved) {
      setStudentRequests((prev) => prev.map((r) => (r.id === id ? saved : r)));
      refreshAuditLogs();
    }
  };

  const handleDeleteRequest = async (id) => {
    const ok = await api.deleteStudentRequest(id);
    if (ok) {
      setStudentRequests((prev) => prev.filter((r) => r.id !== id));
      refreshAuditLogs();
    }
  };

  const handleRequestFromRecords = async (id, recordsNote, candidateDocumentId = null) => {
    const res = await api.requestFromRecords(id, recordsNote, candidateDocumentId);
    if (res.success) {
      await refreshAllFromDatabase();
    }
    return res;
  };

  // Toast notifications
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  };

  const handleGlobalSearch = (query) => {
    if (query && query.trim()) {
      setSearchQuery(query.trim());
      setCurrentView('search');
    }
  };

  const handleUploadSuccess = async (newDoc, file = null) => {
    const created = await api.createDocument(newDoc, file);
    if (created) {
      setDocuments((prev) => [created, ...prev]);
      const dbCats = await api.getCategories();
      if (dbCats) setCategories(dbCats);
      refreshAuditLogs();
      setCurrentView('documents');
      return true;
    }
    return false;
  };

  const handleUpdateDocument = async (id, updatedFields) => {
    const res = await api.updateDocument(id, updatedFields);
    if (res.ok && res.document) {
      setDocuments((prev) => prev.map((d) => (d.id === id ? res.document : d)));
      if (selectedDocForModal?.id === id) setSelectedDocForModal(res.document);
      const dbCats = await api.getCategories();
      if (dbCats) setCategories(dbCats);
      refreshAuditLogs();
    }
    return res;
  };

  const handleDeleteDocument = async (id) => {
    const res = await api.deleteDocument(id);
    if (res.ok) {
      setDocuments((prev) => prev.filter((d) => d.id !== id));
      const dbCats = await api.getCategories();
      if (dbCats) setCategories(dbCats);
      refreshAuditLogs();
    }
    return res;
  };

  const handleToggleDocumentLock = async (id, isLocked) => {
    const res = await api.setDocumentLock(id, isLocked);
    if (res.success && res.document) {
      setDocuments((prev) => prev.map((d) => (d.id === id ? res.document : d)));
      if (selectedDocForModal?.id === id) setSelectedDocForModal(res.document);
      refreshAuditLogs();
    }
    return res;
  };

  const handleToggleDocumentHold = async (id, onHold, holdReason = '') => {
    const res = await api.setDocumentHold(id, onHold, holdReason);
    if (res.success && res.document) {
      setDocuments((prev) => prev.map((d) => (d.id === id ? res.document : d)));
      if (selectedDocForModal?.id === id) setSelectedDocForModal(res.document);
      refreshAuditLogs();
    }
    return res;
  };

  const handleAddCategory = async (newCat) => {
    const created = await api.createCategory(newCat);
    if (created) {
      setCategories((prev) => [...prev, created]);
      refreshAuditLogs();
    }
  };

  const handleUpdateCategory = async (id, catData) => {
    const saved = await api.updateCategory(id, catData);
    if (saved) {
      setCategories((prev) => prev.map((c) => (c.id === id ? saved : c)));
      const dbDocs = await api.getDocuments();
      if (dbDocs) setDocuments(dbDocs);
      refreshAuditLogs();
    }
  };

  const handleDeleteCategory = async (id) => {
    const res = await api.deleteCategory(id);
    if (res.ok) {
      setCategories((prev) => prev.filter((c) => c.id !== id));
      refreshAuditLogs();
    }
    return res;
  };

  const handleAddDepartment = async (deptData) => {
    const res = await api.createDepartment(deptData);
    if (res.success && res.department) {
      setDepartments((prev) => [...prev, res.department]);
      refreshAuditLogs();
    }
    return res;
  };

  const handleUpdateDepartment = async (origCode, deptData) => {
    const res = await api.updateDepartment(origCode, deptData);
    if (res.success && res.department) {
      await refreshAllFromDatabase();
    }
    return res;
  };

  const handleDeleteDepartment = async (code) => {
    const res = await api.deleteDepartment(code);
    if (res.ok) {
      setDepartments((prev) => prev.filter((d) => d.code !== code));
      refreshAuditLogs();
    }
    return res;
  };

  const handleAddCourse = async (courseData) => {
    const res = await api.createCourse(courseData);
    if (res.success && res.course) {
      setCourses((prev) => [...prev, res.course]);
      refreshAuditLogs();
    }
    return res;
  };

  const handleUpdateCourse = async (origCode, courseData) => {
    const res = await api.updateCourse(origCode, courseData);
    if (res.success && res.course) {
      await refreshAllFromDatabase();
    }
    return res;
  };

  const handleDeleteCourse = async (code) => {
    const res = await api.deleteCourse(code);
    if (res.ok) {
      setCourses((prev) => prev.filter((c) => c.code !== code));
      refreshAuditLogs();
    }
    return res;
  };

  const handleSaveSettings = async (newSettings) => {
    const res = await api.saveSettings(newSettings);
    if (res.success && res.settings) {
      setSettings(res.settings);
      refreshAuditLogs();
    }
    return res;
  };

  // Restore State Handler
  const handleRestoreState = async () => {
    await refreshAllFromDatabase();
    setCurrentView('documents');
  };

  const handleLoginSuccess = (user) => {
    if (user) setCurrentUser(user);
    setIsAuthenticated(true);
    setCurrentView('dashboard');
    refreshAllFromDatabase();
    showToast(`Welcome back, ${user?.name || user?.username || 'Admin'}!`);
  };

  const handleLogout = () => {
    clearAuthToken();
    localStorage.removeItem('chmsu_current_session');
    sessionStorage.removeItem('chmsu_current_view');
    setCurrentUser(null);
    setSearchQuery('');
    setDocCategoryFilter('All');
    setDocDepartmentFilter('All');
    setSelectedDocForModal(null);
    setIsAuthenticated(false);
    showToast('You have signed out.');
  };

  // If user is on the Login Screen
  if (!isAuthenticated) {
    return (
      <LoginView
        onLoginSuccess={handleLoginSuccess}
      />
    );
  }

  return (
    <div className="app-container">
      {/* Toast popup */}
      {toastMessage && (
        <div className="toast-notice">
          <CheckCircle2 size={18} color="#10b981" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Document Details Modal */}
      <DocumentModal
        doc={selectedDocForModal}
        currentUser={currentUser}
        onClose={() => setSelectedDocForModal(null)}
        onToggleLock={handleToggleDocumentLock}
        onToggleHold={handleToggleDocumentHold}
        onDocumentUpdated={(updatedDoc) => {
          setDocuments((prev) => prev.map((d) => (d.id === updatedDoc.id ? updatedDoc : d)));
          setSelectedDocForModal(updatedDoc);
          refreshAuditLogs();
        }}
        onRefreshAuditLogs={refreshAuditLogs}
        showToast={showToast}
      />

      {/* Main Sidebar */}
      <Sidebar
        currentUser={currentUser}
        currentView={currentView}
        setCurrentView={setCurrentView}
        isCollapsed={isSidebarCollapsed}
        onLogout={handleLogout}
      />

      {/* Main Workspace */}
      <div className="main-wrapper">
        <Header
          toggleSidebar={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
          onSearch={handleGlobalSearch}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          onLogout={handleLogout}
          currentUser={currentUser}
          documents={currentUser?.role === 'Registrar' ? documents.filter((d) => d.confidentiality === 'Public') : documents}
          onSelectDocument={setSelectedDocForModal}
          auditLogs={auditLogs}
          pendingRecordsCount={studentRequests.filter((r) => r.requestedFromRecords).length}
          onNavigate={setCurrentView}
        />

        <main style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          {currentView === 'dashboard' && (
            <DashboardView
              currentUser={currentUser}
              documents={documents}
              categories={categories}
              studentRequests={studentRequests}
              settings={settings}
              backups={backups}
              onNavigate={setCurrentView}
              onSelectDocument={setSelectedDocForModal}
            />
          )}

          {currentView === 'requests' && (
            <StudentRequestsView
              requests={studentRequests}
              documents={currentUser?.role === 'Registrar' ? documents.filter((d) => d.confidentiality === 'Public') : documents}
              courses={courses}
              onUpdateRequestStatus={handleUpdateRequestStatus}
              onAddRequest={handleAddRequest}
              onUpdateRequest={handleUpdateRequest}
              onDeleteRequest={handleDeleteRequest}
              onSelectDocument={setSelectedDocForModal}
              onRequestFromRecords={handleRequestFromRecords}
              showToast={showToast}
            />
          )}

          {currentView === 'registrar-requests' && (
            <RegistrarRequestsView
              studentRequests={studentRequests}
              documents={documents}
              categories={categories}
              departments={departments}
              onFulfilled={refreshAllFromDatabase}
              onSelectDocument={setSelectedDocForModal}
              showToast={showToast}
            />
          )}

          {currentView === 'documents' && (
            <DocumentsView
              currentUser={currentUser}
              documents={currentUser?.role === 'Registrar' ? documents.filter((d) => d.confidentiality === 'Public') : documents}
              departments={departments}
              categories={categories}
              initialCategoryFilter={docCategoryFilter}
              initialDepartmentFilter={docDepartmentFilter}
              onNavigate={setCurrentView}
              onSelectDocument={setSelectedDocForModal}
              onUpdateDocument={handleUpdateDocument}
              onDeleteDocument={handleDeleteDocument}
              onToggleLock={handleToggleDocumentLock}
              onToggleHold={handleToggleDocumentHold}
              showToast={showToast}
            />
          )}

          {currentView === 'upload' && (
            <UploadWizardView
              departments={departments}
              categories={categories}
              documents={documents}
              currentUser={currentUser}
              onCancel={() => setCurrentView('documents')}
              onUploadSuccess={handleUploadSuccess}
              showToast={showToast}
            />
          )}

          {currentView === 'search' && (
            <SearchResultsView
              query={searchQuery}
              onSearch={handleGlobalSearch}
              currentUser={currentUser}
              studentRequests={studentRequests}
              documents={currentUser?.role === 'Registrar' ? documents.filter((d) => d.confidentiality === 'Public') : documents}
              departments={departments}
              onNavigate={setCurrentView}
              onSelectDocument={setSelectedDocForModal}
              showToast={showToast}
            />
          )}

          {currentView === 'categories' && (
            <CategoriesView
              categories={categories}
              departments={departments}
              courses={courses}
              onAddCategory={handleAddCategory}
              onUpdateCategory={handleUpdateCategory}
              onDeleteCategory={handleDeleteCategory}
              onAddDepartment={handleAddDepartment}
              onUpdateDepartment={handleUpdateDepartment}
              onDeleteDepartment={handleDeleteDepartment}
              onAddCourse={handleAddCourse}
              onUpdateCourse={handleUpdateCourse}
              onDeleteCourse={handleDeleteCourse}
              onSelectCategoryFilter={(catName) => {
                setDocDepartmentFilter('All');
                setDocCategoryFilter(catName);
                setCurrentView('documents');
              }}
              onSelectDepartmentFilter={(deptName) => {
                setDocCategoryFilter('All');
                setDocDepartmentFilter(deptName);
                setCurrentView('documents');
              }}
              showToast={showToast}
            />
          )}

          {currentView === 'backup' && (
            <BackupRecoveryView
              documents={documents}
              categories={categories}
              backups={backups}
              onRefreshBackups={refreshBackups}
              onRestoreState={handleRestoreState}
              showToast={showToast}
            />
          )}

          {currentView === 'audit' && (
            <AuditLogsView
              auditLogs={auditLogs}
              onRefreshLogs={refreshAuditLogs}
            />
          )}

          {currentView === 'guide' && (
            <UserGuideView />
          )}

          {currentView === 'reports' && (
            <ReportsView
              currentUser={currentUser}
              studentRequests={studentRequests}
              documents={documents}
              settings={settings}
              showToast={showToast}
            />
          )}

          {currentView === 'users' && (
            <UsersView showToast={showToast} />
          )}

          {currentView === 'settings' && (
            <SettingsView
              currentUser={currentUser}
              settings={settings}
              onSaveSettings={handleSaveSettings}
              showToast={showToast}
            />
          )}
        </main>
      </div>
    </div>
  );
}
