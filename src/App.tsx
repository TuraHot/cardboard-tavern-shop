import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Analytics } from '@vercel/analytics/react';
import { HomePage } from './pages/HomePage';
import { AuthProvider } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import { AdminRoute } from './components/AdminRoute';
import { SuperAdminRoute } from './components/SuperAdminRoute';
import { PageLoader } from './components/PageLoader';
import { ErrorBoundary } from './components/ErrorBoundary';

// Code-split secondary pages so visitors only download what they open
// (admin page code is never fetched by non-admin users).
const PlayerTournamentPage = lazy(() =>
  import('./pages/PlayerTournamentPage').then((m) => ({ default: m.PlayerTournamentPage })),
);
const AdminTournamentPage = lazy(() =>
  import('./pages/AdminTournamentPage').then((m) => ({ default: m.AdminTournamentPage })),
);
const TvBroadcastPage = lazy(() =>
  import('./pages/TvBroadcastPage').then((m) => ({ default: m.TvBroadcastPage })),
);
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })),
);
const SuperAdminPage = lazy(() =>
  import('./pages/SuperAdminPage').then((m) => ({ default: m.SuperAdminPage })),
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);
const ResetPasswordPage = lazy(() =>
  import('./pages/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })),
);

export const App: React.FC = () => {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <ErrorBoundary>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="/tournament/:id" element={<PlayerTournamentPage />} />
                <Route path="/tournament/:id/tv" element={<TvBroadcastPage />} />
                <Route
                  path="/admin/tournament/:id"
                  element={
                    <AdminRoute>
                      <AdminTournamentPage />
                    </AdminRoute>
                  }
                />
                <Route
                  path="/super-admin"
                  element={
                    <SuperAdminRoute>
                      <SuperAdminPage />
                    </SuperAdminRoute>
                  }
                />
                <Route path="/superadmin" element={<Navigate to="/super-admin" replace />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </ErrorBoundary>
          <Analytics />
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
};

export default App;
