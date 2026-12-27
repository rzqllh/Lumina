import { apiArguments } from '../schemas/api.schema';
import { callDomain } from '@/lib/domain-client';
import type { WorkflowTemplateWithStages, CreateWorkflowTemplateInput, UpdateWorkflowTemplateInput } from '../types/workflow-template-types';

export async function fetchWorkflowTemplates(
  workspaceId: string,
  activeOnly: boolean = false
): Promise<WorkflowTemplateWithStages[]> {
  const args = apiArguments.fetchWorkflowTemplates.parse([workspaceId, activeOnly]);
  return callDomain<WorkflowTemplateWithStages[]>("fetchWorkflowTemplates", args);
}

export async function fetchWorkflowTemplateById(
  workspaceId: string,
  templateId: string
): Promise<WorkflowTemplateWithStages> {
  const args = apiArguments.fetchWorkflowTemplateById.parse([workspaceId, templateId]);
  return callDomain<WorkflowTemplateWithStages>("fetchWorkflowTemplateById", args);
}

export async function createWorkflowTemplate(
  input: CreateWorkflowTemplateInput
): Promise<WorkflowTemplateWithStages> {
  const args = apiArguments.createWorkflowTemplate.parse([input]);
  return callDomain<WorkflowTemplateWithStages>("createWorkflowTemplate", args);
}

export async function updateWorkflowTemplate(
  workspaceId: string,
  templateId: string,
  input: UpdateWorkflowTemplateInput
): Promise<WorkflowTemplateWithStages> {
  const args = apiArguments.updateWorkflowTemplate.parse([workspaceId, templateId, input]);
  return callDomain<WorkflowTemplateWithStages>("updateWorkflowTemplate", args);
}

export async function deleteWorkflowTemplate(
  workspaceId: string,
  templateId: string
): Promise<void> {
  const args = apiArguments.deleteWorkflowTemplate.parse([workspaceId, templateId]);
  await callDomain<void>("deleteWorkflowTemplate", args);
}

export async function duplicateWorkflowTemplate(
  workspaceId: string,
  templateId: string
): Promise<WorkflowTemplateWithStages> {
  const args = apiArguments.duplicateWorkflowTemplate.parse([workspaceId, templateId]);
  return callDomain<WorkflowTemplateWithStages>("duplicateWorkflowTemplate", args);
}
