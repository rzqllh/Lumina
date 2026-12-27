import { apiArguments } from '../schemas/api.schema';
import { callDomain } from '@/lib/domain-client';
import type { Revision, CreateRevisionInput, UpdateRevisionInput } from '../types';

export async function fetchDeliverableRevisions(
  workspaceId: string,
  deliverableId: string
): Promise<Revision[]> {
  const args = apiArguments.fetchDeliverableRevisions.parse([workspaceId, deliverableId]);
  return callDomain<Revision[]>("fetchDeliverableRevisions", args);
}

export async function createDeliverableRevision(input: CreateRevisionInput): Promise<Revision> {
  const args = apiArguments.createDeliverableRevision.parse([input]);
  return callDomain<Revision>("createDeliverableRevision", args);
}

export async function updateRevision(
  workspaceId: string,
  deliverableId: string,
  revisionId: string,
  input: UpdateRevisionInput
): Promise<Revision> {
  const args = apiArguments.updateRevision.parse([workspaceId, deliverableId, revisionId, input]);
  return callDomain<Revision>("updateRevision", args);
}
