import { createBrowserRouter, Navigate } from 'react-router';
import { AppShell } from '@/components/layout/AppShell';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { PublicOnlyRoute } from '@/components/auth/PublicOnlyRoute';
import { LoginRoute } from '@/app/routes/auth/LoginRoute';
import { AuthCallbackRoute } from '@/app/routes/auth/AuthCallbackRoute';
import { DashboardRoute } from '@/app/routes/dashboard/DashboardRoute';
import { CalendarRoute } from '@/app/routes/calendar/CalendarRoute';
import { ClientsListRoute } from '@/app/routes/clients/ClientsListRoute';
import { ClientNewRoute } from '@/app/routes/clients/ClientNewRoute';
import { ClientDetailRoute } from '@/app/routes/clients/ClientDetailRoute';
import { ClientEditRoute } from '@/app/routes/clients/ClientEditRoute';
import { ProjectsListRoute } from '@/app/routes/projects/ProjectsListRoute';
import { ProjectNewRoute } from '@/app/routes/projects/ProjectNewRoute';
import { ProjectDetailRoute } from '@/app/routes/projects/ProjectDetailRoute';
import { ProjectEditRoute } from '@/app/routes/projects/ProjectEditRoute';
import { ServicesListRoute } from '@/app/routes/catalog/ServicesListRoute';
import { ServiceNewRoute } from '@/app/routes/catalog/ServiceNewRoute';
import { ServiceEditRoute } from '@/app/routes/catalog/ServiceEditRoute';
import { PackagesListRoute } from '@/app/routes/catalog/PackagesListRoute';
import { PackageNewRoute } from '@/app/routes/catalog/PackageNewRoute';
import { PackageEditRoute } from '@/app/routes/catalog/PackageEditRoute';
import { WorkflowTemplatesRoute } from '@/app/routes/catalog/WorkflowTemplatesRoute';
import { SettingsRoute } from '@/app/routes/settings/SettingsRoute';
import { GuideRoute } from '@/app/routes/settings/GuideRoute';
import { CollaboratorsRoute } from '@/app/routes/settings/CollaboratorsRoute';
import { PublicBriefIntakeRoute } from '@/app/routes/briefs/PublicBriefIntakeRoute';

import { PublicProjectStatusRoute } from '@/app/routes/portal/PublicProjectStatusRoute';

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
    element: (
      <ProtectedRoute>
        <AppShell />
      </ProtectedRoute>
    ),
    children: [
      // Real Daily Operating Dashboard (Feature #10)
      {
        index: true,
        element: <DashboardRoute />,
      },
      // Real Projects & Engagements Module
      {
        path: 'projects',
        element: <ProjectsListRoute />,
      },
      {
        path: 'projects/new',
        element: <ProjectNewRoute />,
      },
      {
        path: 'projects/:projectId',
        element: <ProjectDetailRoute />,
      },
      {
        path: 'projects/:projectId/edit',
        element: <ProjectEditRoute />,
      },
      // Real Production Calendar Module (Feature #10)
      {
        path: 'calendar',
        element: <CalendarRoute />,
      },
      // Real Clients & Contacts Module
      {
        path: 'clients',
        element: <ClientsListRoute />,
      },
      {
        path: 'clients/new',
        element: <ClientNewRoute />,
      },
      {
        path: 'clients/:clientId',
        element: <ClientDetailRoute />,
      },
      {
        path: 'clients/:clientId/edit',
        element: <ClientEditRoute />,
      },
      // Real Services & Packages Catalog Module
      {
        path: 'services',
        element: <ServicesListRoute />,
      },
      {
        path: 'services/new',
        element: <ServiceNewRoute />,
      },
      {
        path: 'services/:serviceId/edit',
        element: <ServiceEditRoute />,
      },
      {
        path: 'packages',
        element: <PackagesListRoute />,
      },
      {
        path: 'packages/new',
        element: <PackageNewRoute />,
      },
      {
        path: 'packages/:packageId/edit',
        element: <PackageEditRoute />,
      },
      // Real Workflow Templates Catalog Module
      {
        path: 'workflows',
        element: <WorkflowTemplatesRoute />,
      },
      // Real Crew & Collaborators Catalog Module (STAB-P1-001)
      {
        path: 'collaborators',
        element: <CollaboratorsRoute />,
      },
      {
        path: 'settings/collaborators',
        element: <CollaboratorsRoute />,
      },
      // Workspace Settings Hub & Guide
      {
        path: 'settings',
        element: <SettingsRoute />,
      },
      {
        path: 'settings/guide',
        element: <GuideRoute />,
      },
      {
        path: 'guide',
        element: <GuideRoute />,
      },
    ],
  },

  // Public Anonymous Projection Routes (Isolated Shell, No Auth Required)
  {
    path: '/share/:token',
    element: <PublicProjectStatusRoute />,
  },
  {
    path: '/brief/:token',
    element: <PublicBriefIntakeRoute />,
  },

  // Catch-all route
  {
    path: '*',
    element: <Navigate to="/" replace />,
  },
]);
