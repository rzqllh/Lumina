import { useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { safeReturnTo } from '@/lib/safe-url';
import { useAuth, useWorkspace } from '@/lib/auth';
import { authClient } from '@/lib/domain-client';

export function AuthCallbackRoute() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { status } = useAuth();
  const { currentWorkspace, error } = useWorkspace();
  const announced = useRef(false);

  useEffect(() => {
    if (status === 'initializing') return;
    if (status !== 'authenticated' || error) {
      navigate('/login?error=auth_failed', { replace: true });
    } else if (currentWorkspace) {
      if (!announced.current) {
        announced.current = true;
        authClient.publishSessionChange();
      }
      navigate(safeReturnTo(searchParams.get('returnTo')) ?? '/', { replace: true });
    }
  }, [status, currentWorkspace, error, navigate, searchParams]);

  return (
    <main data-testid="auth-callback-loading" className="flex min-h-[100dvh] flex-col items-center justify-center bg-background px-4">
      <div className="flex flex-col items-center gap-3">
        <div aria-label="Signing in" className="h-10 w-10 animate-spin rounded-full border-3 border-border border-t-primary" />
        <p className="text-sm font-medium text-text-muted">Completing sign-in...</p>
      </div>
    </main>
  );
}
