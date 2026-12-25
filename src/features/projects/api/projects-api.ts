import { apiArguments } from '../schemas/api.schema';
import { callDomain } from '@/lib/domain-client';
import type { Project, ProjectWithClient, CreateProjectInput, UpdateProjectInput } from '../types/project-types';

export async function fetchProjects(
  workspaceId: string,
  statusFilter?: string
): Promise<ProjectWithClient[]> {
  const args = apiArguments.fetchProjects.parse([workspaceId, statusFilter]);
  return callDomain<ProjectWithClient[]>("fetchProjects", args);
}

export async function fetchProjectById(
  workspaceId: string,
  projectId: string
): Promise<ProjectWithClient> {
  const args = apiArguments.fetchProjectById.parse([workspaceId, projectId]);
  return callDomain<ProjectWithClient>("fetchProjectById", args);
}

export async function createProject(input: CreateProjectInput): Promise<Project> {
  const args = apiArguments.createProject.parse([input]);
  return callDomain<Project>("createProject", args);
}

export async function updateProject(
  workspaceId: string,
  projectId: string,
  input: UpdateProjectInput
): Promise<Project> {
  const args = apiArguments.updateProject.parse([workspaceId, projectId, input]);
  return callDomain<Project>("updateProject", args);
}

export async function deleteProject(workspaceId: string, projectId: string): Promise<void> {
  const args = apiArguments.deleteProject.parse([workspaceId, projectId]);
  await callDomain<void>("deleteProject", args);
}
