import { apiArguments } from "../../../../src/features/finance/schemas/api.schema";
import type {
  Payment,
  CreatePaymentInput,
  UpdatePaymentInput,
  Expense,
  CreateExpenseInput,
  UpdateExpenseInput,
  Collaborator,
  CreateCollaboratorInput,
  UpdateCollaboratorInput,
  CollaboratorEngagement,
  CreateCollaboratorEngagementInput,
  UpdateCollaboratorEngagementInput,
} from "../../../../src/features/finance/types";
import type { Project } from "../../../../src/features/projects/types/project-types";
import { ApiError } from "../../db/context";
import type { TrustedDataClient } from "../../db/repository";

export function createFinanceApi(repository: TrustedDataClient) {
  // ── Payments ─────────────────────────────────────────────────────────────────

  async function fetchProjectPayments(
    workspaceId: string,
    projectId: string
  ): Promise<Payment[]> {
    apiArguments.fetchProjectPayments.parse([workspaceId, projectId]);
    const { data, error } = await repository
      .from('payments')
      .select('*')
      .eq('workspace_id', workspaceId)
      .eq('project_id', projectId)
      .order('due_date', { ascending: true })
      .order('created_at', { ascending: true });

    if (error) throw error;
    return (data || []) as Payment[];
  }

  async function createPayment(input: CreatePaymentInput): Promise<Payment> {
    apiArguments.createPayment.parse([input]);
    const { data, error } = await repository
      .from('payments')
      .insert({
        workspace_id: input.workspace_id,
        project_id: input.project_id,
        type: input.type,
        label: input.label || null,
        amount: input.amount,
        due_date: input.due_date,
        status: input.status ?? 'pending',
        paid_date: input.paid_date || null,
        payment_method: input.payment_method || null,
        notes: input.notes || null,
      })
      .select('*')
      .single();

    if (error) throw error;
    return data as Payment;
  }

  async function updatePayment(
    workspaceId: string,
    projectId: string,
    paymentId: string,
    input: UpdatePaymentInput
  ): Promise<Payment> {
    apiArguments.updatePayment.parse([workspaceId, projectId, paymentId, input]);
    const updatePayload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (input.type !== undefined) updatePayload.type = input.type;
    if (input.label !== undefined) updatePayload.label = input.label || null;
    if (input.amount !== undefined) updatePayload.amount = input.amount;
    if (input.due_date !== undefined) updatePayload.due_date = input.due_date;
    if (input.status !== undefined) updatePayload.status = input.status;
    if (input.paid_date !== undefined) updatePayload.paid_date = input.paid_date || null;
    if (input.payment_method !== undefined)
      updatePayload.payment_method = input.payment_method || null;
    if (input.notes !== undefined) updatePayload.notes = input.notes || null;

    const { data, error } = await repository
      .from('payments')
      .update(updatePayload)
      .eq('workspace_id', workspaceId)
      .eq('project_id', projectId)
      .eq('id', paymentId)
      .select('*')
      .single();

    if (error) throw error;
    return data as Payment;
  }

  async function deletePayment(
    workspaceId: string,
    projectId: string,
    paymentId: string
  ): Promise<void> {
    apiArguments.deletePayment.parse([workspaceId, projectId, paymentId]);
    const { error } = await repository
      .from('payments')
      .delete()
      .eq('workspace_id', workspaceId)
      .eq('project_id', projectId)
      .eq('id', paymentId);

    if (error) throw error;
  }

  // ── Expenses ─────────────────────────────────────────────────────────────────

  async function fetchProjectExpenses(
    workspaceId: string,
    projectId: string
  ): Promise<Expense[]> {
    apiArguments.fetchProjectExpenses.parse([workspaceId, projectId]);
    const { data, error } = await repository
      .from('expenses')
      .select('*')
      .eq('workspace_id', workspaceId)
      .eq('project_id', projectId)
      .order('date', { ascending: false });

    if (error) throw error;
    return (data || []) as Expense[];
  }

  async function createExpense(input: CreateExpenseInput): Promise<Expense> {
    apiArguments.createExpense.parse([input]);
    const { data, error } = await repository
      .from('expenses')
      .insert({
        workspace_id: input.workspace_id,
        project_id: input.project_id,
        label: input.label,
        amount: input.amount,
        date: input.date,
        category: input.category || null,
        notes: input.notes || null,
      })
      .select('*')
      .single();

    if (error) throw error;
    return data as Expense;
  }

  async function updateExpense(
    workspaceId: string,
    projectId: string,
    expenseId: string,
    input: UpdateExpenseInput
  ): Promise<Expense> {
    apiArguments.updateExpense.parse([workspaceId, projectId, expenseId, input]);
    const updatePayload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (input.label !== undefined) updatePayload.label = input.label;
    if (input.amount !== undefined) updatePayload.amount = input.amount;
    if (input.date !== undefined) updatePayload.date = input.date;
    if (input.category !== undefined) updatePayload.category = input.category || null;
    if (input.notes !== undefined) updatePayload.notes = input.notes || null;

    const { data, error } = await repository
      .from('expenses')
      .update(updatePayload)
      .eq('workspace_id', workspaceId)
      .eq('project_id', projectId)
      .eq('id', expenseId)
      .select('*')
      .single();

    if (error) throw error;
    return data as Expense;
  }

  async function deleteExpense(
    workspaceId: string,
    projectId: string,
    expenseId: string
  ): Promise<void> {
    apiArguments.deleteExpense.parse([workspaceId, projectId, expenseId]);
    const { error } = await repository
      .from('expenses')
      .delete()
      .eq('workspace_id', workspaceId)
      .eq('project_id', projectId)
      .eq('id', expenseId);

    if (error) throw error;
  }

  // ── Collaborators & Engagements ──────────────────────────────────────────────

  async function fetchWorkspaceCollaborators(workspaceId: string): Promise<Collaborator[]> {
    apiArguments.fetchWorkspaceCollaborators.parse([workspaceId]);
    const { data, error } = await repository
      .from('collaborators')
      .select('*')
      .eq('workspace_id', workspaceId)
      .order('name', { ascending: true });

    if (error) throw error;
    return (data || []) as Collaborator[];
  }

  async function createCollaborator(input: CreateCollaboratorInput): Promise<Collaborator> {
    apiArguments.createCollaborator.parse([input]);
    const { data, error } = await repository
      .from('collaborators')
      .insert({
        workspace_id: input.workspace_id,
        name: input.name,
        phone: input.phone || null,
        email: input.email || null,
        specialty: input.specialty || null,
        notes: input.notes || null,
      })
      .select('*')
      .single();

    if (error) throw error;
    return data as Collaborator;
  }

  async function updateCollaborator(
    workspaceId: string,
    collaboratorId: string,
    input: UpdateCollaboratorInput
  ): Promise<Collaborator> {
    apiArguments.updateCollaborator.parse([workspaceId, collaboratorId, input]);
    const { data, error } = await repository
      .from('collaborators')
      .update({
        name: input.name,
        phone: input.phone || null,
        email: input.email || null,
        specialty: input.specialty || null,
        notes: input.notes || null,
        updated_at: new Date().toISOString(),
      })
      .eq('workspace_id', workspaceId)
      .eq('id', collaboratorId)
      .select('*')
      .single();

    if (error) throw error;
    return data as Collaborator;
  }

  async function deleteCollaborator(
    workspaceId: string,
    collaboratorId: string
  ): Promise<void> {
    apiArguments.deleteCollaborator.parse([workspaceId, collaboratorId]);
    // Check if collaborator is engaged in any projects (historical accounting safety)
    const { data: engagements, error: checkError } = await repository
      .from('collaborator_engagements')
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('collaborator_id', collaboratorId)
      .limit(1);

    if (checkError) throw checkError;

    if (engagements && engagements.length > 0) {
      throw new ApiError(409, "CONFLICT",
        'Cannot delete crew member assigned to existing or historical projects. Historical crew records are preserved for accounting integrity.'
      );
    }

    const { error } = await repository
      .from('collaborators')
      .delete()
      .eq('workspace_id', workspaceId)
      .eq('id', collaboratorId);

    if (error) {
      if (error.code === '23503' || error.code === 'CONFLICT') {
        throw new ApiError(409, "CONFLICT",
          'Cannot delete crew member assigned to existing or historical projects. Historical crew records are preserved for accounting integrity.'
        );
      }
      throw error;
    }
  }

  async function fetchProjectCollaboratorEngagements(
    workspaceId: string,
    projectId: string
  ): Promise<CollaboratorEngagement[]> {
    apiArguments.fetchProjectCollaboratorEngagements.parse([workspaceId, projectId]);
    const { data, error } = await repository
      .from('collaborator_engagements')
      .select('*, collaborator:collaborators(*)')
      .eq('workspace_id', workspaceId)
      .eq('project_id', projectId)
      .order('created_at', { ascending: true });

    if (error) throw error;
    return (data || []) as CollaboratorEngagement[];
  }

  async function createCollaboratorEngagement(
    input: CreateCollaboratorEngagementInput
  ): Promise<CollaboratorEngagement> {
    apiArguments.createCollaboratorEngagement.parse([input]);
    const { data, error } = await repository
      .from('collaborator_engagements')
      .insert({
        workspace_id: input.workspace_id,
        project_id: input.project_id,
        collaborator_id: input.collaborator_id,
        role_label: input.role_label,
        agreed_fee: input.agreed_fee,
        payment_status: input.payment_status ?? 'unpaid',
        paid_amount: input.paid_amount ?? 0,
        notes: input.notes || null,
      })
      .select('*, collaborator:collaborators(*)')
      .single();

    if (error) throw error;
    return data as CollaboratorEngagement;
  }

  async function updateCollaboratorEngagement(
    workspaceId: string,
    projectId: string,
    engagementId: string,
    input: UpdateCollaboratorEngagementInput
  ): Promise<CollaboratorEngagement> {
    apiArguments.updateCollaboratorEngagement.parse([workspaceId, projectId, engagementId, input]);
    const updatePayload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (input.role_label !== undefined) updatePayload.role_label = input.role_label;
    if (input.agreed_fee !== undefined) updatePayload.agreed_fee = input.agreed_fee;
    if (input.payment_status !== undefined) updatePayload.payment_status = input.payment_status;
    if (input.paid_amount !== undefined) updatePayload.paid_amount = input.paid_amount;
    if (input.notes !== undefined) updatePayload.notes = input.notes || null;

    const { data, error } = await repository
      .from('collaborator_engagements')
      .update(updatePayload)
      .eq('workspace_id', workspaceId)
      .eq('project_id', projectId)
      .eq('id', engagementId)
      .select('*, collaborator:collaborators(*)')
      .single();

    if (error) throw error;
    return data as CollaboratorEngagement;
  }

  async function deleteCollaboratorEngagement(
    workspaceId: string,
    projectId: string,
    engagementId: string
  ): Promise<void> {
    apiArguments.deleteCollaboratorEngagement.parse([workspaceId, projectId, engagementId]);
    const { error } = await repository
      .from('collaborator_engagements')
      .delete()
      .eq('workspace_id', workspaceId)
      .eq('project_id', projectId)
      .eq('id', engagementId);

    if (error) throw error;
  }

  // ── Project Closure RPCs ─────────────────────────────────────────────────────

  async function closeProjectRpc(projectId: string): Promise<Project> {
    apiArguments.closeProjectRpc.parse([projectId]);
    const { data, error } = await repository.rpc('close_project', {
      p_project_id: projectId,
    });

    if (error) throw error;
    return data as Project;
  }

  async function forceCloseProjectRpc(projectId: string, reason: string): Promise<Project> {
    apiArguments.forceCloseProjectRpc.parse([projectId, reason]);
    const { data, error } = await repository.rpc('force_close_project', {
      p_project_id: projectId,
      p_reason: reason,
    });

    if (error) throw error;
    return data as Project;
  }

  async function reopenProjectRpc(projectId: string): Promise<Project> {
    apiArguments.reopenProjectRpc.parse([projectId]);
    const { data, error } = await repository.rpc('reopen_project', {
      p_project_id: projectId,
    });

    if (error) throw error;
    return data as Project;
  }
  return { fetchProjectPayments, createPayment, updatePayment, deletePayment, fetchProjectExpenses, createExpense, updateExpense, deleteExpense, fetchWorkspaceCollaborators, createCollaborator, updateCollaborator, deleteCollaborator, fetchProjectCollaboratorEngagements, createCollaboratorEngagement, updateCollaboratorEngagement, deleteCollaboratorEngagement, closeProjectRpc, forceCloseProjectRpc, reopenProjectRpc };
}
