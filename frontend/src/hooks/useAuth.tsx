import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from '../services/api';
import type { LoginResponse, User } from '../types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  selectedCaseId: number | null;
  setSelectedCaseId: (id: number | null) => void;
  login: (identifier: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const SELECTED_CASE_KEY = 'foreqy_selected_case_id';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedCaseId, setSelectedCaseIdState] = useState<number | null>(() => {
    const saved = localStorage.getItem(SELECTED_CASE_KEY);
    return saved ? Number(saved) : null;
  });

  const setSelectedCaseId = useCallback((id: number | null) => {
    setSelectedCaseIdState(id);
    if (id !== null) {
      localStorage.setItem(SELECTED_CASE_KEY, String(id));
    } else {
      localStorage.removeItem(SELECTED_CASE_KEY);
    }
  }, []);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    apiRequest<User>('/api/auth/me')
      .then((u) => setUser(u))
      .catch(() => {
        setStoredToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (identifier: string, password: string) => {
    const res = await apiRequest<LoginResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    setStoredToken(res.access_token);
    setUser(res.user);
  };

  const logout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore if token already expired
    } finally {
      setStoredToken(null);
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, selectedCaseId, setSelectedCaseId, login, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
