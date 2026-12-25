import { apiArguments } from '../schemas/api.schema';
import { callDomain } from '@/lib/domain-client';
import type { Deliverable, CreateDeliverableInput, UpdateDeliverableInput, DeliverableStatus } from '../types';

export async function fetchProjectDeliverables(
  workspaceId: string,
  projectId: string
): Promise<Deliverable[]> {
  const args = apiArguments.fetchProjectDeliverables.parse([workspaceId, projectId]);
  return callDomain<Deliverable[]>("fetchProjectDeliverables", args);
}

export async function createDeliverable(input: CreateDeliverableInput): Promise<Deliverable> {
  const args = apiArguments.createDeliverable.parse([input]);
  return callDomain<Deliverable>("createDeliverable", args);
}

export async function updateDeliverable(
  workspaceId: string,
  projectId: string,
  deliverableId: string,
  input: UpdateDeliverableInput
): Promise<Deliverable> {
  const args = apiArguments.updateDeliverable.parse([workspaceId, projectId, deliverableId, input]);
  return callDomain<Deliverable>("updateDeliverable", args);
}

export async function updateDeliverableStatus(
  workspaceId: string,
  projectId: string,
  deliverableId: string,
  status: DeliverableStatus
): Promise<Deliverable> {
  const args = apiArguments.updateDeliverableStatus.parse([workspaceId, projectId, deliverableId, status]);
  return callDomain<Deliverable>("updateDeliverableStatus", args);
}

export async function deleteDeliverable(
  workspaceId: string,
  projectId: string,
  deliverableId: string
): Promise<void> {
  const args = apiArguments.deleteDeliverable.parse([workspaceId, projectId, deliverableId]);
  await callDomain<void>("deleteDeliverable", args);
}
