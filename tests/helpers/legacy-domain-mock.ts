import type { TrustedDataClient } from '../../backend/src/db/repository';
import { runOperationWithClient } from '../../backend/src/domain/operation-registry';
import type { DomainOperationName } from '@/lib/domain-operation-names';
import type { AuthSession, WorkspaceInfo } from '@/lib/auth/types';
import { safeReturnTo } from '@/lib/safe-url';
import type { supabase } from './legacy-db-fixture';

// Test-only adapter: keep historical UI regression fixtures while executing
// the relocated server operation, never substitute this for the Worker.
export function buildLegacyDomainMock(fixture: typeof supabase) {
  const client = fixture as unknown as TrustedDataClient;
  return {
    callDomain: async <T>(operation: DomainOperationName, args: readonly unknown[]) =>
      await runOperationWithClient(client, operation, args) as T,
    authClient: {
      publishSessionChange: () => {},
      getSession: async (): Promise<AuthSession | null> => {
        const result = await fixture.auth.getSession();
        if (result?.error) throw new Error(result.error.message);
        const session = result?.data?.session;
        return session ? {
          user: { id: session.user.id, email: session.user.email, user_metadata: session.user.user_metadata },
          expiresAt: new Date(Date.now() + 3600_000).toISOString(),
        } : null;
      },
      startGoogle: async (returnTo?: string) => {
        const redirectUrl = new URL('/auth/callback', window.location.origin);
        const destination = safeReturnTo(returnTo);
        if (destination) redirectUrl.searchParams.set('returnTo', destination);
        const result = await fixture.auth.signInWithOAuth({
          provider: 'google', options: { redirectTo: redirectUrl.toString(), scopes: 'openid email profile' },
        });
        if (result?.error) throw new Error(result.error.message);
      },
      logout: async () => {
        const result = await fixture.auth.signOut();
        if (result?.error) throw new Error(result.error.message);
      },
      bootstrapWorkspace: async (): Promise<WorkspaceInfo> => {
        const result = await fixture.rpc('bootstrap_personal_workspace');
        if (result?.error) throw new Error(result.error.message);
        const row = result?.data?.[0];
        if (!row) throw new Error('Workspace bootstrap returned no records');
        return { id: row.workspace_id, name: row.workspace_name, role: row.member_role, isNew: row.is_new };
      },
      subscribe: (refresh: () => void) => {
        const result = fixture.auth.onAuthStateChange(refresh);
        return () => result?.data?.subscription?.unsubscribe();
      },
    },
  };
}
