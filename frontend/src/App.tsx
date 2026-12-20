import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { AppShell } from './layouts/AppShell';
import { LoginPage } from './pages/LoginPage';
import { LandingPage } from './pages/LandingPage';
import { DashboardPage } from './pages/DashboardPage';
import { CasesPage } from './pages/CasesPage';
import { CaseDetailPage } from './pages/CaseDetailPage';
import { EvidencePage } from './pages/EvidencePage';
import { ProfilePage } from './pages/ProfilePage';
import { AssistantPage } from './pages/AssistantPage';
import { FieldModePage } from './pages/FieldModePage';
import { AdminPage } from './pages/AdminPage';

export const HomeOrLanding: React.FC = () => {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return (
      <div className="min-h-screen bg-[#080D18] flex items-center justify-center text-slate-300 text-sm">
        Loading ForeQY AI...
      </div>
    );
  }
  if (!user) {
    if (location.pathname !== '/') {
      return <Navigate to="/login" replace />;
    }
    return <LandingPage />;
  }
  return <AppShell />;
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/welcome" element={<LandingPage />} />
          <Route path="/" element={<HomeOrLanding />}>
            <Route index element={<DashboardPage />} />
            <Route path="cases" element={<CasesPage />} />
            <Route path="cases/:caseId" element={<CaseDetailPage />} />
            <Route path="evidence" element={<EvidencePage />} />
            <Route path="assistant" element={<AssistantPage />} />
            <Route path="field" element={<FieldModePage />} />
            <Route path="admin" element={<AdminPage />} />
            <Route path="profile" element={<ProfilePage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
