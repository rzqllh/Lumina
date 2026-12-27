import { apiArguments } from "../../../../src/features/deliverables/schemas/api.schema";
import type {
  Deliverable,
  CreateDeliverableInput,
  UpdateDeliverableInput,
  DeliverableStatus,
} from "../../../../src/features/deliverables/types";
import type { TrustedDataClient } from "../../db/repository";

export function createDeliverablesApi(repository: TrustedDataClient) {
  async function fetchProjectDeliverables(
    workspaceId: string,
    projectId: string
  ): Promise<Deliverable[]> {
    apiArguments.fetchProjectDeliverables.parse([workspaceId, projectId]);
    const { data, error } = await repository
      .from('deliverables')
      .select('*, revisions(*)')
      .eq('workspace_id', workspaceId)
      .eq('project_id', projectId)
      .order('deadline', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: true });

    if (error) throw error;
    return (data || []) as Deliverable[];
  }

  async function createDeliverable(input: CreateDeliverableInput): Promise<Deliverable> {
    apiArguments.createDeliverable.parse([input]);
    const { data, error } = await repository
      .from('deliverables')
      .insert({
        workspace_id: input.workspace_id,
        project_id: input.project_id,
        label: input.label,
        quantity: input.quantity ?? null,
        type_label: input.type_label ?? null,
        deadline: input.deadline || null,
        status: input.status ?? 'planned',
        notes: input.notes || null,
      })
      .select('*, revisions(*)')
      .single();

    if (error) throw error;
    return data as Deliverable;
  }

  async function updateDeliverable(
    workspaceId: string,
    projectId: string,
    deliverableId: string,
    input: UpdateDeliverableInput
  ): Promise<Deliverable> {
    apiArguments.updateDeliverable.parse([workspaceId, projectId, deliverableId, input]);
    const updatePayload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (input.label !== undefined) updatePayload.label = input.label;
    if (input.quantity !== undefined) updatePayload.quantity = input.quantity;
    if (input.type_label !== undefined) updatePayload.type_label = input.type_label;
    if (input.deadline !== undefined) updatePayload.deadline = input.deadline || null;
    if (input.status !== undefined) updatePayload.status = input.status;
    if (input.notes !== undefined) updatePayload.notes = input.notes || null;

    const { data, error } = await repository
      .from('deliverables')
      .update(updatePayload)
      .eq('workspace_id', workspaceId)
      .eq('project_id', projectId)
      .eq('id', deliverableId)
      .select('*, revisions(*)')
      .single();

    if (error) throw error;
    return data as Deliverable;
  }

  async function updateDeliverableStatus(
    workspaceId: string,
    projectId: string,
    deliverableId: string,
    status: DeliverableStatus
  ): Promise<Deliverable> {
    apiArguments.updateDeliverableStatus.parse([workspaceId, projectId, deliverableId, status]);
    return updateDeliverable(workspaceId, projectId, deliverableId, { status });
  }

  async function deleteDeliverable(
    workspaceId: string,
    projectId: string,
    deliverableId: string
  ): Promise<void> {
    apiArguments.deleteDeliverable.parse([workspaceId, projectId, deliverableId]);
    const { error } = await repository
      .from('deliverables')
      .delete()
      .eq('workspace_id', workspaceId)
      .eq('project_id', projectId)
      .eq('id', deliverableId);

    if (error) throw error;
  }
  return { fetchProjectDeliverables, createDeliverable, updateDeliverable, updateDeliverableStatus, deleteDeliverable };
}
