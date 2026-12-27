import { apiArguments } from "../../../../src/features/project-workflow/schemas/api.schema";
import type {
  ProjectWorkflowStage,
  CreateProjectStageInput,
  UpdateProjectStageInput,
  StageStatus,
} from "../../../../src/features/project-workflow/types";
import type { TrustedDataClient } from "../../db/repository";

export function createProjectStagesApi(repository: TrustedDataClient) {
  async function fetchProjectStages(
    workspaceId: string,
    projectId: string
  ): Promise<ProjectWorkflowStage[]> {
    apiArguments.fetchProjectStages.parse([workspaceId, projectId]);
    const { data, error } = await repository
      .from('project_workflow_stages')
      .select('*')
      .eq('workspace_id', workspaceId)
      .eq('project_id', projectId)
      .order('position', { ascending: true });

    if (error) throw error;
    return (data || []) as ProjectWorkflowStage[];
  }

  async function createProjectStage(
    input: CreateProjectStageInput
  ): Promise<ProjectWorkflowStage> {
    apiArguments.createProjectStage.parse([input]);
    // If position is not provided, find the max position
    let pos = input.position;
    if (pos === undefined) {
      const { data: existing } = await repository
        .from('project_workflow_stages')
        .select('position')
        .eq('project_id', input.project_id)
        .order('position', { ascending: false })
        .limit(1);

      pos = existing && existing.length > 0 ? (existing[0].position ?? 0) + 1 : 0;
    }

    const { data, error } = await repository
      .from('project_workflow_stages')
      .insert({
        workspace_id: input.workspace_id,
        project_id: input.project_id,
        label: input.label,
        position: pos,
        status: input.status ?? 'not_started',
      })
      .select()
      .single();

    if (error) throw error;
    return data as ProjectWorkflowStage;
  }

  async function updateProjectStage(
    workspaceId: string,
    projectId: string,
    stageId: string,
    input: UpdateProjectStageInput
  ): Promise<ProjectWorkflowStage> {
    apiArguments.updateProjectStage.parse([workspaceId, projectId, stageId, input]);
    const updatePayload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (input.label !== undefined) updatePayload.label = input.label;
    if (input.position !== undefined) updatePayload.position = input.position;
    if (input.status !== undefined) updatePayload.status = input.status;

    const { data, error } = await repository
      .from('project_workflow_stages')
      .update(updatePayload)
      .eq('workspace_id', workspaceId)
      .eq('project_id', projectId)
      .eq('id', stageId)
      .select()
      .single();

    if (error) throw error;
    return data as ProjectWorkflowStage;
  }

  async function updateStageStatus(
    workspaceId: string,
    projectId: string,
    stageId: string,
    status: StageStatus
  ): Promise<ProjectWorkflowStage> {
    apiArguments.updateStageStatus.parse([workspaceId, projectId, stageId, status]);
    return updateProjectStage(workspaceId, projectId, stageId, { status });
  }

  async function reorderProjectStages(
    workspaceId: string,
    projectId: string,
    stageOrders: { id: string; position: number }[]
  ): Promise<void> {
    [workspaceId, projectId, stageOrders] = apiArguments.reorderProjectStages.parse([workspaceId, projectId, stageOrders]);
    const { error } = await repository.rpc("reorder_project_stages", { workspaceId, projectId, stageOrders });
    if (error) throw error;
  }

  async function deleteProjectStage(
    workspaceId: string,
    projectId: string,
    stageId: string
  ): Promise<void> {
    apiArguments.deleteProjectStage.parse([workspaceId, projectId, stageId]);
    const { error } = await repository
      .from('project_workflow_stages')
      .delete()
      .eq('workspace_id', workspaceId)
      .eq('project_id', projectId)
      .eq('id', stageId);

    if (error) throw error;
  }

  async function applyWorkflowTemplate(
    projectId: string,
    templateId: string,
    mode: 'replace' | 'append' = 'append'
  ): Promise<ProjectWorkflowStage[]> {
    apiArguments.applyWorkflowTemplate.parse([projectId, templateId, mode]);
    const { data, error } = await repository.rpc('apply_workflow_template_to_project', {
      p_project_id: projectId,
      p_template_id: templateId,
      p_mode: mode,
    });

    if (error) throw error;
    return (data || []) as ProjectWorkflowStage[];
  }
  return { fetchProjectStages, createProjectStage, updateProjectStage, updateStageStatus, reorderProjectStages, deleteProjectStage, applyWorkflowTemplate };
}
