// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { User } from '@supabase/supabase-js';
import { AdminRoute } from './AdminRoute';
import { SuperAdminRoute } from './SuperAdminRoute';
import { useAuth, type AuthContextValue } from '../contexts/AuthContext';

vi.mock('../contexts/AuthContext', () => ({
  useAuth: vi.fn(),
}));

const mockedUseAuth = vi.mocked(useAuth);

const baseAuth: AuthContextValue = {
  session: null,
  user: null,
  profile: null,
  isAdmin: false,
  isSuperAdmin: false,
  loading: false,
  isPasswordRecovery: false,
  isTimeoutWarningOpen: false,
  secondsRemaining: 60,
  logoutReason: null,
  signIn: vi.fn(),
  signUp: vi.fn(),
  resendConfirmationEmail: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
  updatePassword: vi.fn(),
  updateProfile: vi.fn(),
  refreshProfile: vi.fn(),
  signOut: vi.fn(),
  extendSession: vi.fn(),
  clearLogoutReason: vi.fn(),
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('AdminRoute', () => {
  it('shows loader while auth state is loading', () => {
    mockedUseAuth.mockReturnValue({ ...baseAuth, loading: true });

    const { container } = render(
      <MemoryRouter initialEntries={['/admin/tournament/abc']}>
        <Routes>
          <Route
            path="/admin/tournament/:id"
            element={
              <AdminRoute>
                <div>Admin Content</div>
              </AdminRoute>
            }
          />
          <Route path="/tournament/:id" element={<div>Public Tournament</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.queryByText('Admin Content')).toBeNull();
    expect(screen.queryByText('Public Tournament')).toBeNull();
    expect(container.querySelector('.animate-spin')).toBeTruthy();
  });

  it('redirects non-admin visitors to the public tournament page', () => {
    mockedUseAuth.mockReturnValue({ ...baseAuth, isAdmin: false });

    render(
      <MemoryRouter initialEntries={['/admin/tournament/t-123']}>
        <Routes>
          <Route
            path="/admin/tournament/:id"
            element={
              <AdminRoute>
                <div>Admin Content</div>
              </AdminRoute>
            }
          />
          <Route path="/tournament/:id" element={<div>Public Tournament</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.queryByText('Admin Content')).toBeNull();
    expect(screen.getByText('Public Tournament')).toBeTruthy();
  });

  it('renders protected children for admins', () => {
    mockedUseAuth.mockReturnValue({ ...baseAuth, isAdmin: true });

    render(
      <MemoryRouter initialEntries={['/admin/tournament/t-123']}>
        <Routes>
          <Route
            path="/admin/tournament/:id"
            element={
              <AdminRoute>
                <div>Admin Content</div>
              </AdminRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Admin Content')).toBeTruthy();
  });
});

describe('SuperAdminRoute', () => {
  it('redirects unauthenticated visitors to login with redirect param', () => {
    mockedUseAuth.mockReturnValue({ ...baseAuth, user: null, isSuperAdmin: false });

    render(
      <MemoryRouter initialEntries={['/super-admin']}>
        <Routes>
          <Route
            path="/super-admin"
            element={
              <SuperAdminRoute>
                <div>SuperAdmin Studio</div>
              </SuperAdminRoute>
            }
          />
          <Route path="/login" element={<div>Login Page</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Login Page')).toBeTruthy();
  });

  it('shows access denied screen for signed-in non-superadmin users', () => {
    mockedUseAuth.mockReturnValue({
      ...baseAuth,
      user: { email: 'staff@example.com' } as User,
      isAdmin: true,
      isSuperAdmin: false,
    });

    render(
      <MemoryRouter initialEntries={['/super-admin']}>
        <Routes>
          <Route
            path="/super-admin"
            element={
              <SuperAdminRoute>
                <div>SuperAdmin Studio</div>
              </SuperAdminRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('ไม่มีสิทธิ์เข้าถึงหน้านี้')).toBeTruthy();
    expect(screen.getByText('staff@example.com')).toBeTruthy();
  });

  it('renders protected children for superadmins', () => {
    mockedUseAuth.mockReturnValue({
      ...baseAuth,
      user: { email: 'owner@example.com' } as User,
      isAdmin: true,
      isSuperAdmin: true,
    });

    render(
      <MemoryRouter initialEntries={['/super-admin']}>
        <Routes>
          <Route
            path="/super-admin"
            element={
              <SuperAdminRoute>
                <div>SuperAdmin Studio</div>
              </SuperAdminRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('SuperAdmin Studio')).toBeTruthy();
  });
});
