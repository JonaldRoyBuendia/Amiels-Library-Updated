import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch, setCsrfToken } from '../lib/api';
import type { AuthSessionUser, LibrarySettings } from '../types/library';

interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface AuthContextValue {
  user: AuthSessionUser | null;
  settings: LibrarySettings | null;
  unreadNotifications: number;
  isDemoData: boolean;
  loading: boolean;
  toasts: ToastMessage[];
  notify: (text: string, type?: 'success' | 'error' | 'info') => void;
  dismissToast: (id: number) => void;
  refreshAuth: () => Promise<void>;
  login: (email: string, password: string) => Promise<AuthSessionUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthSessionUser | null>(null);
  const [settings, setSettings] = useState<LibrarySettings | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [isDemoData, setIsDemoData] = useState(true);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((text: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await apiFetch<{
        user: AuthSessionUser | null;
        csrfToken: string | null;
        unreadNotifications?: number;
        settings?: LibrarySettings;
        isDemoData?: boolean;
      }>('/api/auth/me');
      setUser(res.user);
      setCsrfToken(res.csrfToken);
      setUnreadNotifications(res.unreadNotifications ?? 0);
      if (res.settings) setSettings(res.settings);
      if (typeof res.isDemoData === 'boolean') setIsDemoData(res.isDemoData);
    } catch {
      setUser(null);
      setCsrfToken(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiFetch<{
      user: AuthSessionUser;
      csrfToken: string;
      settings: LibrarySettings;
    }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setCsrfToken(res.csrfToken);
    setUser(res.user);
    setSettings(res.settings);
    void refreshAuth();
    return res.user;
  }, [refreshAuth]);

  const logout = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore logout network error
    }
    setCsrfToken(null);
    setUser(null);
    setUnreadNotifications(0);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        settings,
        unreadNotifications,
        isDemoData,
        loading,
        toasts,
        notify,
        dismissToast,
        refreshAuth,
        login,
        logout,
      }}
    >
      {children}
      {/* Floating feedback toasts */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="no-print fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-start justify-between gap-3 rounded-[3px] border px-4 py-3 text-sm book-page-stack ${
                t.type === 'error'
                  ? 'bg-[#F9EAEA] border-[#E4BEBE] text-[#9B2C2C]'
                  : t.type === 'info'
                    ? 'bg-[#241811] border-[#4A3325] text-[#F7F3EA]'
                    : 'bg-[#F7F3EA] border-[#DFC29D] text-[#563826]'
              }`}
            >
              <span>{t.text}</span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="text-xs font-medium opacity-70 hover:opacity-100 shrink-0"
              >
                Dismiss
              </button>
            </div>
          ))}
        </div>
      )}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
