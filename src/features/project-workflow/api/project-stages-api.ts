import { apiArguments } from '../schemas/api.schema';
import { callDomain } from '@/lib/domain-client';
import type { ProjectWorkflowStage, CreateProjectStageInput, UpdateProjectStageInput, StageStatus } from '../types';

export async function fetchProjectStages(
  workspaceId: string,
  projectId: string
): Promise<ProjectWorkflowStage[]> {
  const args = apiArguments.fetchProjectStages.parse([workspaceId, projectId]);
  return callDomain<ProjectWorkflowStage[]>("fetchProjectStages", args);
}

export async function createProjectStage(
  input: CreateProjectStageInput
): Promise<ProjectWorkflowStage> {
  const args = apiArguments.createProjectStage.parse([input]);
  return callDomain<ProjectWorkflowStage>("createProjectStage", args);
}

export async function updateProjectStage(
  workspaceId: string,
  projectId: string,
  stageId: string,
  input: UpdateProjectStageInput
): Promise<ProjectWorkflowStage> {
  const args = apiArguments.updateProjectStage.parse([workspaceId, projectId, stageId, input]);
  return callDomain<ProjectWorkflowStage>("updateProjectStage", args);
}

export async function updateStageStatus(
  workspaceId: string,
  projectId: string,
  stageId: string,
  status: StageStatus
): Promise<ProjectWorkflowStage> {
  const args = apiArguments.updateStageStatus.parse([workspaceId, projectId, stageId, status]);
  return callDomain<ProjectWorkflowStage>("updateStageStatus", args);
}

export async function reorderProjectStages(
  workspaceId: string,
  projectId: string,
  stageOrders: { id: string; position: number }[]
): Promise<void> {
  const args = apiArguments.reorderProjectStages.parse([workspaceId, projectId, stageOrders]);
  await callDomain<void>("reorderProjectStages", args);
}

export async function deleteProjectStage(
  workspaceId: string,
  projectId: string,
  stageId: string
): Promise<void> {
  const args = apiArguments.deleteProjectStage.parse([workspaceId, projectId, stageId]);
  await callDomain<void>("deleteProjectStage", args);
}

export async function applyWorkflowTemplate(
  projectId: string,
  templateId: string,
  mode: 'replace' | 'append' = 'append'
): Promise<ProjectWorkflowStage[]> {
  const args = apiArguments.applyWorkflowTemplate.parse([projectId, templateId, mode]);
  return callDomain<ProjectWorkflowStage[]>("applyWorkflowTemplate", args);
}
