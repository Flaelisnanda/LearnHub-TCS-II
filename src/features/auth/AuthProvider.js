import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { maskToken } from '../../security/tokenManager.js';
import { setApiAuthToken, setOnUnauthorized } from '../learning/apiStorage.js';
import { setStorageScope } from '../learning/persistence.js';
import {
  clearStoredSession,
  loadStoredSession,
  loginWithBackend,
  logoutFromBackend,
  registerWithBackend,
  saveStoredSession,
} from './authService.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [session, setSession] = useState(null);

  const applySession = useCallback(async nextSession => {
    if (!nextSession) {
      setApiAuthToken(null);
      setStorageScope('default');
      await clearStoredSession();
      setSession(null);
      return null;
    }
    const normalized = await saveStoredSession(nextSession);
    setApiAuthToken(normalized.token);
    setStorageScope(normalized.user.id);
    setSession(normalized);
    return normalized;
  }, []);

  useEffect(() => {
    setOnUnauthorized(() => {
      setApiAuthToken(null);
      setStorageScope('default');
      clearStoredSession();
      setSession(null);
      setError('Sua sessão expirou. Entre novamente para continuar.');
    });
    return () => setOnUnauthorized(null);
  }, []);

  useEffect(() => {
    let active = true;
    loadStoredSession().then(saved => {
      if (!active) return;
      if (saved) {
        setApiAuthToken(saved.token);
        setStorageScope(saved.user.id);
        setSession(saved);
      }
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(
    async credentials => {
      setBusy(true);
      setError('');
      try {
        const next = await loginWithBackend(credentials);
        await applySession(next);
        return true;
      } catch (err) {
        setError(err.message || 'Não foi possível entrar.');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [applySession],
  );

  const register = useCallback(
    async payload => {
      setBusy(true);
      setError('');
      try {
        const next = await registerWithBackend(payload);
        await applySession(next);
        return true;
      } catch (err) {
        setError(err.message || 'Não foi possível concluir o cadastro.');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [applySession],
  );

  const continueAsGuest = useCallback(async () => {
    setBusy(true);
    setError('');
    try {
      await applySession({
        token: null,
        user: { id: 'guest', name: 'Visitante', email: '' },
        mode: 'guest',
      });
      return true;
    } finally {
      setBusy(false);
    }
  }, [applySession]);

  const logout = useCallback(async () => {
    setBusy(true);
    try {
      await logoutFromBackend(session?.token);
      await applySession(null);
    } finally {
      setBusy(false);
    }
  }, [applySession, session?.token]);

  const clearError = useCallback(() => setError(''), []);

  const value = useMemo(
    () => ({
      ready,
      busy,
      error,
      user: session?.user ?? null,
      tokenPreview: maskToken(session?.token),
      expiresAt: session?.expiresAt ?? null,
      mode: session?.mode ?? null,
      authenticated: Boolean(session?.user),
      login,
      register,
      continueAsGuest,
      logout,
      clearError,
    }),
    [ready, busy, error, session, login, register, continueAsGuest, logout, clearError],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
