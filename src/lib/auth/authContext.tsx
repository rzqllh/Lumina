import React, { useEffect, useState, useMemo, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { AuthContext } from './contexts';
import type { AuthContextValue, AuthStatus } from './types';

export interface AuthProviderProps {
  children: React.ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const queryClient = useQueryClient();
  const previousIdentity = useRef<string | null>(null);
  const updateIdentity = React.useCallback(
    (nextSession: Session | null) => {
      const nextId = nextSession?.user.id ?? null;
      if (previousIdentity.current !== nextId) {
        queryClient.clear();
        previousIdentity.current = nextId;
      }
    },
    [queryClient]
  );
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>('initializing');
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let isMounted = true;
    let receivedAuthEvent = false;
    // Remove the retired workspace response cache without touching other application caches.
    if (typeof caches !== 'undefined') void caches.delete('supabase-api-cache').catch(() => {});

    // 1. Initial session restore
    supabase.auth
      .getSession()
      .then(({ data, error: sessionError }) => {
        if (!isMounted || receivedAuthEvent) return;
        if (sessionError) {
          setError(sessionError);
          setStatus('error');
          return;
        }
        updateIdentity(data.session);
        setSession(data.session);
        setUser(data.session?.user ?? null);
        setStatus(data.session ? 'authenticated' : 'unauthenticated');
      })
      .catch((err: unknown) => {
        if (!isMounted || receivedAuthEvent) return;
        setError(err instanceof Error ? err : new Error(String(err)));
        setStatus('error');
      });

    // 2. Subscribe to auth state changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      if (!isMounted) return;
      receivedAuthEvent = true;
      updateIdentity(newSession);
      setSession(newSession);
      setUser(newSession?.user ?? null);
      setStatus(newSession ? 'authenticated' : 'unauthenticated');
      setError(null);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [updateIdentity]);

  const signInWithGoogle = async (returnTo?: string): Promise<{ error: Error | null }> => {
    try {
      setError(null);
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      const redirectUrl = new URL('/auth/callback', origin);
      if (returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//')) {
        redirectUrl.searchParams.set('returnTo', returnTo);
      }

      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUrl.toString(),
          scopes: 'openid email profile',
        },
      });

      if (oauthError) {
        setError(oauthError);
        return { error: oauthError };
      }
      return { error: null };
    } catch (err: unknown) {
      const errorObj = err instanceof Error ? err : new Error(String(err));
      setError(errorObj);
      return { error: errorObj };
    }
  };

  const signOut = React.useCallback(async (): Promise<{ error: Error | null }> => {
    try {
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) {
        setError(signOutError);
        return { error: signOutError };
      }
      updateIdentity(null);
      setSession(null);
      setUser(null);
      setStatus('unauthenticated');
      setError(null);
      return { error: null };
    } catch (err: unknown) {
      const errorObj = err instanceof Error ? err : new Error(String(err));
      setError(errorObj);
      return { error: errorObj };
    }
  }, [updateIdentity]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user,
      status,
      error,
      signInWithGoogle,
      signOut,
    }),
    [session, user, status, error, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
