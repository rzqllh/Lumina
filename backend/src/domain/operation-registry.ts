import type { TrustedDataClient } from "../db/repository";
import type { DomainOperationName } from "../../../src/lib/domain-operation-names";
import { apiArguments as briefs } from "../../../src/features/briefs/schemas/api.schema";
import { apiArguments as catalog } from "../../../src/features/catalog/schemas/api.schema";
import { apiArguments as clients } from "../../../src/features/clients/schemas/api.schema";
import { apiArguments as dashboard } from "../../../src/features/dashboard/schemas/api.schema";
import { apiArguments as deliverables } from "../../../src/features/deliverables/schemas/api.schema";
import { apiArguments as files } from "../../../src/features/files/schemas/api.schema";
import { apiArguments as finance } from "../../../src/features/finance/schemas/api.schema";
import { apiArguments as project_pricing } from "../../../src/features/project-pricing/schemas/api.schema";
import { apiArguments as project_workflow } from "../../../src/features/project-workflow/schemas/api.schema";
import { apiArguments as projects } from "../../../src/features/projects/schemas/api.schema";
import { apiArguments as sessions } from "../../../src/features/sessions/schemas/api.schema";
import { apiArguments as workflow_templates } from "../../../src/features/workflow-templates/schemas/api.schema";
import { createBriefsApi } from "./adapters/briefs-api";
import { createPackagesApi } from "./adapters/packages-api";
import { createServicesApi } from "./adapters/services-api";
import { createClientsApi } from "./adapters/clients-api";
import { createDashboardApi } from "./adapters/dashboard-api";
import { createDeliverablesApi } from "./adapters/deliverables-api";
import { createRevisionsApi } from "./adapters/revisions-api";
import { createFilesApi } from "./adapters/files-api";
import { createFinanceApi } from "./adapters/finance-api";
import { createProjectServicesApi } from "./adapters/project-services-api";
import { createProjectStagesApi } from "./adapters/project-stages-api";
import { createProjectTasksApi } from "./adapters/project-tasks-api";
import { createProjectsApi } from "./adapters/projects-api";
import { createSessionsApi } from "./adapters/sessions-api";
import { createWorkflowTemplatesApi } from "./adapters/workflow-templates-api";

const operationSchemas = {
  ...briefs,
  ...catalog,
  ...clients,
  ...dashboard,
  ...deliverables,
  ...files,
  ...finance,
  ...project_pricing,
  ...project_workflow,
  ...projects,
  ...sessions,
  ...workflow_templates,
} satisfies Record<DomainOperationName, { parse(value: unknown): unknown[] }>;
const publicOperations: ReadonlySet<DomainOperationName> = new Set(["getPublicBriefIntakeRpc", "submitPublicBriefRpc", "getPublicProjectStatusRpc"]);
export function isOperationName(name: string): name is DomainOperationName { return Object.hasOwn(operationSchemas, name); }
export function isPublicOperation(name: DomainOperationName) { return publicOperations.has(name); }

export function runOperationWithClient(client: TrustedDataClient, name: DomainOperationName, args: unknown): Promise<unknown> {
  const parsed = operationSchemas[name].parse(args);
  const operations = {
    ...createBriefsApi(client),
    ...createPackagesApi(client),
    ...createServicesApi(client),
    ...createClientsApi(client),
    ...createDashboardApi(client),
    ...createDeliverablesApi(client),
    ...createRevisionsApi(client),
    ...createFilesApi(client),
    ...createFinanceApi(client),
    ...createProjectServicesApi(client),
    ...createProjectStagesApi(client),
    ...createProjectTasksApi(client),
    ...createProjectsApi(client),
    ...createSessionsApi(client),
    ...createWorkflowTemplatesApi(client),
  } satisfies Record<DomainOperationName, (...args: never[]) => Promise<unknown>>;
  return Reflect.apply(operations[name], undefined, parsed) as Promise<unknown>;
}

