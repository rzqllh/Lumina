import React, { useEffect, useState, useMemo, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { authClient } from '@/lib/domain-client';
import { AuthContext } from './contexts';
import type { AuthContextValue, AuthStatus, AuthSession } from './types';

export interface AuthProviderProps { children: React.ReactNode }

export function AuthProvider({ children }: AuthProviderProps) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<AuthSession | null>(null);
  const [status, setStatus] = useState<AuthStatus>('initializing');
  const [error, setError] = useState<Error | null>(null);
  const generation = useRef(0);
  const previousUser = useRef<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function restore() {
      const request = ++generation.current;
      try {
        const next = await authClient.getSession();
        if (!mounted || request !== generation.current) return;
        const nextId = next?.user.id ?? null;
        if (previousUser.current !== nextId) {
          await queryClient.cancelQueries();
          if (!mounted || request !== generation.current) return;
          queryClient.clear();
        }
        previousUser.current = nextId;
        setSession(next);
        setStatus(next ? 'authenticated' : 'unauthenticated');
        setError(null);
      } catch (err: unknown) {
        if (!mounted || request !== generation.current) return;
        if (previousUser.current) {
          await queryClient.cancelQueries();
          if (!mounted || request !== generation.current) return;
          queryClient.clear();
          previousUser.current = null;
        }
        setSession(null);
        setError(err instanceof Error ? err : new Error('Failed to restore session'));
        setStatus('error');
      }
    }
    void restore();
    const unsubscribe = authClient.subscribe(() => { void restore(); });
    return () => { mounted = false; ++generation.current; unsubscribe(); };
  }, [queryClient]);

  const signInWithGoogle = async (returnTo?: string): Promise<{ error: Error | null }> => {
    try {
      setError(null);
      await authClient.startGoogle(returnTo);
      return { error: null };
    } catch (err: unknown) {
      const failure = err instanceof Error ? err : new Error('Unable to initialize sign-in');
      setError(failure);
      return { error: failure };
    }
  };

  const signOut = async (): Promise<{ error: Error | null }> => {
    try {
      ++generation.current;
      await authClient.logout();
      ++generation.current;
      await queryClient.cancelQueries();
      queryClient.clear();
      previousUser.current = null;
      setSession(null);
      setStatus('unauthenticated');
      setError(null);
      return { error: null };
    } catch (err: unknown) {
      const failure = err instanceof Error ? err : new Error('Unable to sign out');
      setError(failure);
      return { error: failure };
    }
  };

  const value = useMemo<AuthContextValue>(() => ({
    session, user: session?.user ?? null, status, error, signInWithGoogle, signOut,
  }), [session, status, error]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
