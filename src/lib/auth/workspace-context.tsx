import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { authClient } from '@/lib/domain-client';
import { WorkspaceContext } from './contexts';
import { useAuth } from './use-auth';
import type { WorkspaceContextValue, WorkspaceInfo } from './types';

export interface WorkspaceProviderProps {
  children: React.ReactNode;
}

export function WorkspaceProvider({ children }: WorkspaceProviderProps) {
  const { user, status } = useAuth();
  const isAuthenticated = status === 'authenticated' && !!user?.id;

  const {
    data: currentWorkspace = null,
    isLoading,
    error,
    refetch,
  } = useQuery<WorkspaceInfo | null, Error>({
    queryKey: ['workspace', user?.id],
    queryFn: async () => {
      if (!isAuthenticated) return null;

      return authClient.bootstrapWorkspace();
    },
    enabled: isAuthenticated,
    staleTime: 1000 * 60 * 5, // 5 minutes
  });

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      currentWorkspace,
      workspaceId: currentWorkspace?.id ?? null,
      isLoading: isAuthenticated ? isLoading : false,
      error: error ?? null,
      refetchWorkspace: async () => {
        await refetch();
      },
    }),
    [currentWorkspace, isAuthenticated, isLoading, error, refetch]
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}
