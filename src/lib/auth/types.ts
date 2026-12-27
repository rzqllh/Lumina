export interface AuthUser {
  id: string;
  email: string;
  user_metadata: { full_name?: string; avatar_url?: string };
}

export interface AuthSession {
  user: AuthUser;
  expiresAt: string;
  isDevAdmin?: boolean;
}

export type AuthStatus = 'initializing' | 'authenticated' | 'unauthenticated' | 'error';

export interface WorkspaceInfo {
  id: string;
  name: string;
  role: string;
  isNew?: boolean;
}

export interface AuthContextValue {
  session: AuthSession | null;
  user: AuthUser | null;
  status: AuthStatus;
  error: Error | null;
  signInWithGoogle: (returnTo?: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<{ error: Error | null }>;
}

export interface WorkspaceContextValue {
  currentWorkspace: WorkspaceInfo | null;
  workspaceId: string | null;
  isLoading: boolean;
  error: Error | null;
  refetchWorkspace: () => Promise<void>;
}
