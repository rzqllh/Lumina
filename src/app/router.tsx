import { createBrowserRouter, Navigate } from 'react-router';
import { AppShell } from '@/components/layout/AppShell';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { PublicOnlyRoute } from '@/components/auth/PublicOnlyRoute';
import { LoginRoute } from '@/app/routes/auth/LoginRoute';
import { AuthCallbackRoute } from '@/app/routes/auth/AuthCallbackRoute';

const routeLoading = (
  <div
    className="min-h-[100dvh] grid place-items-center bg-background text-sm text-text-muted"
    role="status"
  >
    Loading Lumina…
  </div>
);

export const router = createBrowserRouter([
  // Public-only Authentication Routes
  {
    path: '/login',
    element: (
      <PublicOnlyRoute>
        <LoginRoute />
      </PublicOnlyRoute>
    ),
  },
  {
    path: '/auth/callback',
    element: <AuthCallbackRoute />,
  },

  // Authenticated Owner Shell Routes (Protected by ProtectedRoute)
  {
    path: '/',
    hydrateFallbackElement: routeLoading,
    element: (
      <ProtectedRoute>
        <AppShell />
      </ProtectedRoute>
    ),
    children: [
      // Real Daily Operating Dashboard (Feature #10)
      {
        index: true,
        lazy: async () => ({
          Component: (await import('@/app/routes/dashboard/DashboardRoute')).DashboardRoute,
        }),
      },
      // Real Projects & Engagements Module
      {
        path: 'projects',
        lazy: async () => ({
          Component: (await import('@/app/routes/projects/ProjectsListRoute')).ProjectsListRoute,
        }),
      },
      {
        path: 'projects/new',
        lazy: async () => ({
          Component: (await import('@/app/routes/projects/ProjectNewRoute')).ProjectNewRoute,
        }),
      },
      {
        path: 'projects/:projectId',
        lazy: async () => ({
          Component: (await import('@/app/routes/projects/ProjectDetailRoute')).ProjectDetailRoute,
        }),
      },
      {
        path: 'projects/:projectId/edit',
        lazy: async () => ({
          Component: (await import('@/app/routes/projects/ProjectEditRoute')).ProjectEditRoute,
        }),
      },
      // Real Production Calendar Module (Feature #10)
      {
        path: 'calendar',
        lazy: async () => ({
          Component: (await import('@/app/routes/calendar/CalendarRoute')).CalendarRoute,
        }),
      },
      // Real Clients & Contacts Module
      {
        path: 'clients',
        lazy: async () => ({
          Component: (await import('@/app/routes/clients/ClientsListRoute')).ClientsListRoute,
        }),
      },
      {
        path: 'clients/new',
        lazy: async () => ({
          Component: (await import('@/app/routes/clients/ClientNewRoute')).ClientNewRoute,
        }),
      },
      {
        path: 'clients/:clientId',
        lazy: async () => ({
          Component: (await import('@/app/routes/clients/ClientDetailRoute')).ClientDetailRoute,
        }),
      },
      {
        path: 'clients/:clientId/edit',
        lazy: async () => ({
          Component: (await import('@/app/routes/clients/ClientEditRoute')).ClientEditRoute,
        }),
      },
      // Real Services & Packages Catalog Module
      {
        path: 'services',
        lazy: async () => ({
          Component: (await import('@/app/routes/catalog/ServicesListRoute')).ServicesListRoute,
        }),
      },
      {
        path: 'services/new',
        lazy: async () => ({
          Component: (await import('@/app/routes/catalog/ServiceNewRoute')).ServiceNewRoute,
        }),
      },
      {
        path: 'services/:serviceId/edit',
        lazy: async () => ({
          Component: (await import('@/app/routes/catalog/ServiceEditRoute')).ServiceEditRoute,
        }),
      },
      {
        path: 'packages',
        lazy: async () => ({
          Component: (await import('@/app/routes/catalog/PackagesListRoute')).PackagesListRoute,
        }),
      },
      {
        path: 'packages/new',
        lazy: async () => ({
          Component: (await import('@/app/routes/catalog/PackageNewRoute')).PackageNewRoute,
        }),
      },
      {
        path: 'packages/:packageId/edit',
        lazy: async () => ({
          Component: (await import('@/app/routes/catalog/PackageEditRoute')).PackageEditRoute,
        }),
      },
      // Real Workflow Templates Catalog Module
      {
        path: 'workflows',
        lazy: async () => ({
          Component: (await import('@/app/routes/catalog/WorkflowTemplatesRoute'))
            .WorkflowTemplatesRoute,
        }),
      },
      // Real Crew & Collaborators Catalog Module (STAB-P1-001)
      {
        path: 'collaborators',
        lazy: async () => ({
          Component: (await import('@/app/routes/settings/CollaboratorsRoute')).CollaboratorsRoute,
        }),
      },
      {
        path: 'settings/collaborators',
        lazy: async () => ({
          Component: (await import('@/app/routes/settings/CollaboratorsRoute')).CollaboratorsRoute,
        }),
      },
      // Workspace Settings Hub & Guide
      {
        path: 'settings',
        lazy: async () => ({
          Component: (await import('@/app/routes/settings/SettingsRoute')).SettingsRoute,
        }),
      },
      {
        path: 'settings/access',
        lazy: async () => ({
          Component: (await import('@/app/routes/settings/AccessAdmissionsRoute')).AccessAdmissionsRoute,
        }),
      },
      {
        path: 'settings/guide',
        lazy: async () => ({
          Component: (await import('@/app/routes/settings/GuideRoute')).GuideRoute,
        }),
      },
      {
        path: 'guide',
        lazy: async () => ({
          Component: (await import('@/app/routes/settings/GuideRoute')).GuideRoute,
        }),
      },
    ],
  },

  // Public Anonymous Projection Routes (Isolated Shell, No Auth Required)
  {
    path: '/share/:token',
    hydrateFallbackElement: routeLoading,
    lazy: async () => ({
      Component: (await import('@/app/routes/portal/PublicProjectStatusRoute'))
        .PublicProjectStatusRoute,
    }),
  },
  {
    path: '/brief/:token',
    hydrateFallbackElement: routeLoading,
    lazy: async () => ({
      Component: (await import('@/app/routes/briefs/PublicBriefIntakeRoute')).PublicBriefIntakeRoute,
    }),
  },

  // Catch-all route
  {
    path: '*',
    element: <Navigate to="/" replace />,
  },
]);
