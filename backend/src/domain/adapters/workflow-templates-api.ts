import { apiArguments } from "../../../../src/features/workflow-templates/schemas/api.schema";
import type {
  WorkflowTemplateStage,
  WorkflowTemplateWithStages,
  CreateWorkflowTemplateInput,
  UpdateWorkflowTemplateInput,
} from "../../../../src/features/workflow-templates/types/workflow-template-types";
import type { TrustedDataClient } from "../../db/repository";

export function createWorkflowTemplatesApi(repository: TrustedDataClient) {
  async function fetchWorkflowTemplates(
    workspaceId: string,
    activeOnly: boolean = false
  ): Promise<WorkflowTemplateWithStages[]> {
    apiArguments.fetchWorkflowTemplates.parse([workspaceId, activeOnly]);
    let query = repository
      .from('workflow_templates')
      .select('*, workflow_template_stages(*)')
      .eq('workspace_id', workspaceId);

    if (activeOnly) {
      query = query.eq('is_active', true);
    }

    query = query.order('name', { ascending: true });

    const { data, error } = await query;
    if (error) throw error;

    return ((data || []) as WorkflowTemplateWithStages[]).map((tmpl) => {
      const stages = (tmpl.workflow_template_stages || []) as WorkflowTemplateStage[];
      stages.sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
      return {
        ...tmpl,
        workflow_template_stages: stages,
      } as WorkflowTemplateWithStages;
    });
  }

  async function fetchWorkflowTemplateById(
    workspaceId: string,
    templateId: string
  ): Promise<WorkflowTemplateWithStages> {
    apiArguments.fetchWorkflowTemplateById.parse([workspaceId, templateId]);
    const { data, error } = await repository
      .from('workflow_templates')
      .select('*, workflow_template_stages(*)')
      .eq('workspace_id', workspaceId)
      .eq('id', templateId)
      .single();

    if (error) throw error;

    const stages = (data.workflow_template_stages || []) as WorkflowTemplateStage[];
    stages.sort((a, b) => (a.position ?? 0) - (b.position ?? 0));

    return {
      ...data,
      workflow_template_stages: stages,
    } as WorkflowTemplateWithStages;
  }

  async function createWorkflowTemplate(
    input: CreateWorkflowTemplateInput
  ): Promise<WorkflowTemplateWithStages> {
    [input] = apiArguments.createWorkflowTemplate.parse([input]);
    const { data, error } = await repository.rpc("create_workflow_template", { input });
    if (error) throw error;
    return data as WorkflowTemplateWithStages;
  }

  async function updateWorkflowTemplate(
    workspaceId: string,
    templateId: string,
    input: UpdateWorkflowTemplateInput
  ): Promise<WorkflowTemplateWithStages> {
    [workspaceId, templateId, input] = apiArguments.updateWorkflowTemplate.parse([workspaceId, templateId, input]);
    const { data, error } = await repository.rpc("update_workflow_template", { workspaceId, templateId, input });
    if (error) throw error;
    return data as WorkflowTemplateWithStages;
  }

  async function deleteWorkflowTemplate(
    workspaceId: string,
    templateId: string
  ): Promise<void> {
    apiArguments.deleteWorkflowTemplate.parse([workspaceId, templateId]);
    const { error } = await repository
      .from('workflow_templates')
      .delete()
      .eq('workspace_id', workspaceId)
      .eq('id', templateId);

    if (error) throw error;
  }

  async function duplicateWorkflowTemplate(
    workspaceId: string,
    templateId: string
  ): Promise<WorkflowTemplateWithStages> {
    apiArguments.duplicateWorkflowTemplate.parse([workspaceId, templateId]);
    const source = await fetchWorkflowTemplateById(workspaceId, templateId);

    return createWorkflowTemplate({
      workspace_id: workspaceId,
      name: `${source.name} (Copy)`,
      description: source.description,
      is_active: source.is_active,
      stages: source.workflow_template_stages.map((s, idx) => ({
        label: s.label,
        position: s.position ?? idx,
      })),
    });
  }
  return { fetchWorkflowTemplates, fetchWorkflowTemplateById, createWorkflowTemplate, updateWorkflowTemplate, deleteWorkflowTemplate, duplicateWorkflowTemplate };
}
