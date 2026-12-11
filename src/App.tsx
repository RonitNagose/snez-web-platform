import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';

import { AppShell } from '@/components/AppShell';
import { AdminRoleProvider } from '@/hooks/use-admin-check';
import { AppThemeProvider } from '@/hooks/use-app-theme';
import { AuthProvider, useAuth } from '@/hooks/use-auth';
import { configError } from '@/lib/supabase';
import { AdminPage } from '@/pages/AdminPage';
import { CanteenAdminPage } from '@/pages/CanteenAdminPage';
import { DocumentViewerPage } from '@/pages/DocumentViewerPage';
import { EventDetailsPage } from '@/pages/EventDetailsPage';
import { FeedbackPage } from '@/pages/FeedbackPage';
import { FoodPage } from '@/pages/FoodPage';
import { HomePage } from '@/pages/HomePage';
import { LoginPage } from '@/pages/LoginPage';
import { NotesPage } from '@/pages/NotesPage';
import { NotificationsPage } from '@/pages/NotificationsPage';
import { SignupPage } from '@/pages/SignupPage';
import { SubjectPage } from '@/pages/SubjectPage';
import { WelcomePage } from '@/pages/WelcomePage';

function AuthLoadingView() {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 14,
        background: 'var(--bg)',
      }}>
      <img
        src="/images/snez-mark.png"
        alt="Snez"
        style={{ width: 52, height: 52, objectFit: 'contain' }}
      />
      <span className="snez-spinner" />
    </div>
  );
}

function ProtectedRoute({
  children,
  hideBottomNav = false,
}: {
  children: ReactNode;
  hideBottomNav?: boolean;
}) {
  const { isReady, session } = useAuth();
  if (!isReady) return <AuthLoadingView />;
  if (!session) return <Navigate to="/welcome" replace />;
  return <AppShell hideBottomNav={hideBottomNav}>{children}</AppShell>;
}

function PublicOnlyRoute({ children }: { children: ReactNode }) {
  const { isReady, session } = useAuth();
  if (!isReady) return <AuthLoadingView />;
  if (session) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function CanteenOwnerRoute() {
  const { isReady, session } = useAuth();
  if (!isReady) return <AuthLoadingView />;
  if (!session) return <CanteenAdminPage />;
  return (
    <AppShell hideBottomNav>
      <CanteenAdminPage />
    </AppShell>
  );
}

export default function App() {
  if (configError) {
    return (
      <div className="snez-auth-shell">
        <div className="snez-auth-card">
          <h1 className="snez-auth-title" style={{ fontSize: 24 }}>
            Supabase configuration needed
          </h1>
          <p className="snez-auth-subtitle">{configError}</p>
        </div>
      </div>
    );
  }

  return (
    <AppThemeProvider>
      <AuthProvider>
        <AdminRoleProvider>
          <BrowserRouter>
            <Routes>
              <Route
                path="/welcome"
                element={
                  <PublicOnlyRoute>
                    <WelcomePage />
                  </PublicOnlyRoute>
                }
              />
              <Route
                path="/login"
                element={
                  <PublicOnlyRoute>
                    <LoginPage />
                  </PublicOnlyRoute>
                }
              />
              <Route
                path="/signup"
                element={
                  <PublicOnlyRoute>
                    <SignupPage />
                  </PublicOnlyRoute>
                }
              />

              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <HomePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/events/:id"
                element={
                  <ProtectedRoute hideBottomNav>
                    <EventDetailsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/notes"
                element={
                  <ProtectedRoute>
                    <NotesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/subject"
                element={
                  <ProtectedRoute>
                    <SubjectPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/document-viewer/:id"
                element={
                  <ProtectedRoute hideBottomNav>
                    <DocumentViewerPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/food"
                element={
                  <ProtectedRoute>
                    <FoodPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/notifications"
                element={
                  <ProtectedRoute hideBottomNav>
                    <NotificationsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/notifications/:id"
                element={
                  <ProtectedRoute hideBottomNav>
                    <NotificationsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/feedback"
                element={
                  <ProtectedRoute hideBottomNav>
                    <FeedbackPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute hideBottomNav>
                    <AdminPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/canteen-admin" element={<CanteenOwnerRoute />} />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AdminRoleProvider>
      </AuthProvider>
    </AppThemeProvider>
  );
}
