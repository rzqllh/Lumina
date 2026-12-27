import { apiArguments } from '../schemas/api.schema';
import { callDomain } from '@/lib/domain-client';
import type { ProjectService, AddServiceSnapshotInput, AddCustomLineInput, UpdateProjectServiceInput } from '../types/project-pricing-types';

export async function fetchProjectServices(
  workspaceId: string,
  projectId: string
): Promise<ProjectService[]> {
  const args = apiArguments.fetchProjectServices.parse([workspaceId, projectId]);
  return callDomain<ProjectService[]>("fetchProjectServices", args);
}

export async function addServiceSnapshot(input: AddServiceSnapshotInput): Promise<ProjectService> {
  const args = apiArguments.addServiceSnapshot.parse([input]);
  return callDomain<ProjectService>("addServiceSnapshot", args);
}

export async function addCustomLine(input: AddCustomLineInput): Promise<ProjectService> {
  const args = apiArguments.addCustomLine.parse([input]);
  return callDomain<ProjectService>("addCustomLine", args);
}

export async function updateProjectService(
  id: string,
  workspaceId: string,
  input: UpdateProjectServiceInput
): Promise<ProjectService> {
  const args = apiArguments.updateProjectService.parse([id, workspaceId, input]);
  return callDomain<ProjectService>("updateProjectService", args);
}

export async function removeProjectService(id: string, workspaceId: string): Promise<void> {
  const args = apiArguments.removeProjectService.parse([id, workspaceId]);
  await callDomain<void>("removeProjectService", args);
}

export async function applyPackageToProject(
  workspaceId: string,
  projectId: string,
  packageId: string
): Promise<number> {
  const args = apiArguments.applyPackageToProject.parse([workspaceId, projectId, packageId]);
  return callDomain<number>("applyPackageToProject", args);
}
