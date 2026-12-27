import { apiArguments } from '../schemas/api.schema';
import { callDomain } from '@/lib/domain-client';
import type { Payment, CreatePaymentInput, UpdatePaymentInput, Expense, CreateExpenseInput, UpdateExpenseInput, Collaborator, CreateCollaboratorInput, UpdateCollaboratorInput, CollaboratorEngagement, CreateCollaboratorEngagementInput, UpdateCollaboratorEngagementInput } from '../types';
import type { Project } from '@/features/projects';

export async function fetchProjectPayments(
  workspaceId: string,
  projectId: string
): Promise<Payment[]> {
  const args = apiArguments.fetchProjectPayments.parse([workspaceId, projectId]);
  return callDomain<Payment[]>("fetchProjectPayments", args);
}

export async function createPayment(input: CreatePaymentInput): Promise<Payment> {
  const args = apiArguments.createPayment.parse([input]);
  return callDomain<Payment>("createPayment", args);
}

export async function updatePayment(
  workspaceId: string,
  projectId: string,
  paymentId: string,
  input: UpdatePaymentInput
): Promise<Payment> {
  const args = apiArguments.updatePayment.parse([workspaceId, projectId, paymentId, input]);
  return callDomain<Payment>("updatePayment", args);
}

export async function deletePayment(
  workspaceId: string,
  projectId: string,
  paymentId: string
): Promise<void> {
  const args = apiArguments.deletePayment.parse([workspaceId, projectId, paymentId]);
  await callDomain<void>("deletePayment", args);
}

export async function fetchProjectExpenses(
  workspaceId: string,
  projectId: string
): Promise<Expense[]> {
  const args = apiArguments.fetchProjectExpenses.parse([workspaceId, projectId]);
  return callDomain<Expense[]>("fetchProjectExpenses", args);
}

export async function createExpense(input: CreateExpenseInput): Promise<Expense> {
  const args = apiArguments.createExpense.parse([input]);
  return callDomain<Expense>("createExpense", args);
}

export async function updateExpense(
  workspaceId: string,
  projectId: string,
  expenseId: string,
  input: UpdateExpenseInput
): Promise<Expense> {
  const args = apiArguments.updateExpense.parse([workspaceId, projectId, expenseId, input]);
  return callDomain<Expense>("updateExpense", args);
}

export async function deleteExpense(
  workspaceId: string,
  projectId: string,
  expenseId: string
): Promise<void> {
  const args = apiArguments.deleteExpense.parse([workspaceId, projectId, expenseId]);
  await callDomain<void>("deleteExpense", args);
}

export async function fetchWorkspaceCollaborators(workspaceId: string): Promise<Collaborator[]> {
  const args = apiArguments.fetchWorkspaceCollaborators.parse([workspaceId]);
  return callDomain<Collaborator[]>("fetchWorkspaceCollaborators", args);
}

export async function createCollaborator(input: CreateCollaboratorInput): Promise<Collaborator> {
  const args = apiArguments.createCollaborator.parse([input]);
  return callDomain<Collaborator>("createCollaborator", args);
}

export async function updateCollaborator(
  workspaceId: string,
  collaboratorId: string,
  input: UpdateCollaboratorInput
): Promise<Collaborator> {
  const args = apiArguments.updateCollaborator.parse([workspaceId, collaboratorId, input]);
  return callDomain<Collaborator>("updateCollaborator", args);
}

export async function deleteCollaborator(
  workspaceId: string,
  collaboratorId: string
): Promise<void> {
  const args = apiArguments.deleteCollaborator.parse([workspaceId, collaboratorId]);
  await callDomain<void>("deleteCollaborator", args);
}

export async function fetchProjectCollaboratorEngagements(
  workspaceId: string,
  projectId: string
): Promise<CollaboratorEngagement[]> {
  const args = apiArguments.fetchProjectCollaboratorEngagements.parse([workspaceId, projectId]);
  return callDomain<CollaboratorEngagement[]>("fetchProjectCollaboratorEngagements", args);
}

export async function createCollaboratorEngagement(
  input: CreateCollaboratorEngagementInput
): Promise<CollaboratorEngagement> {
  const args = apiArguments.createCollaboratorEngagement.parse([input]);
  return callDomain<CollaboratorEngagement>("createCollaboratorEngagement", args);
}

export async function updateCollaboratorEngagement(
  workspaceId: string,
  projectId: string,
  engagementId: string,
  input: UpdateCollaboratorEngagementInput
): Promise<CollaboratorEngagement> {
  const args = apiArguments.updateCollaboratorEngagement.parse([workspaceId, projectId, engagementId, input]);
  return callDomain<CollaboratorEngagement>("updateCollaboratorEngagement", args);
}

export async function deleteCollaboratorEngagement(
  workspaceId: string,
  projectId: string,
  engagementId: string
): Promise<void> {
  const args = apiArguments.deleteCollaboratorEngagement.parse([workspaceId, projectId, engagementId]);
  await callDomain<void>("deleteCollaboratorEngagement", args);
}

export async function closeProjectRpc(projectId: string): Promise<Project> {
  const args = apiArguments.closeProjectRpc.parse([projectId]);
  return callDomain<Project>("closeProjectRpc", args);
}

export async function forceCloseProjectRpc(projectId: string, reason: string): Promise<Project> {
  const args = apiArguments.forceCloseProjectRpc.parse([projectId, reason]);
  return callDomain<Project>("forceCloseProjectRpc", args);
}

export async function reopenProjectRpc(projectId: string): Promise<Project> {
  const args = apiArguments.reopenProjectRpc.parse([projectId]);
  return callDomain<Project>("reopenProjectRpc", args);
}
