import { apiArguments } from "../../../../src/features/briefs/schemas/api.schema";
import type {
  Brief,
  BriefSection,
  BriefField,
  BriefSubmission,
  BriefTemplate,
  CreateBriefSectionInput,
  UpdateBriefSectionInput,
  CreateBriefFieldInput,
  UpdateBriefFieldInput,
  PublicBriefIntakeData,
} from "../../../../src/features/briefs/types";
import type { TrustedDataClient } from "../../db/repository";

export function createBriefsApi(repository: TrustedDataClient) {
  // ── Canonical Project Brief ──────────────────────────────────────────────────

  async function fetchProjectBrief(
    workspaceId: string,
    projectId: string
  ): Promise<Brief | null> {
    apiArguments.fetchProjectBrief.parse([workspaceId, projectId]);
    const { data, error } = await repository
      .from('briefs')
      .select(
        `
        *,
        sections:brief_sections(
          *,
          fields:brief_fields(*)
        )
      `
      )
      .eq('workspace_id', workspaceId)
      .eq('project_id', projectId)
      .maybeSingle();

    if (error) throw error;
    if (!data) return null;

    // Sort sections and their fields by position
    const rawBrief = data as Brief;
    if (rawBrief.sections) {
      rawBrief.sections.sort((a, b) => a.position - b.position);
      for (const sec of rawBrief.sections) {
        if (sec.fields) {
          sec.fields.sort((a, b) => a.position - b.position);
        }
      }
    }

    return rawBrief;
  }

  // ── Brief Sections CRUD ──────────────────────────────────────────────────────

  async function createBriefSection(input: CreateBriefSectionInput): Promise<BriefSection> {
    apiArguments.createBriefSection.parse([input]);
    const { data, error } = await repository
      .from('brief_sections')
      .insert({
        brief_id: input.brief_id,
        label: input.label,
        instruction_text: input.instruction_text || null,
        position: input.position ?? 0,
      })
      .select('*')
      .single();

    if (error) throw error;
    return data as BriefSection;
  }

  async function updateBriefSection(
    sectionId: string,
    input: UpdateBriefSectionInput
  ): Promise<BriefSection> {
    apiArguments.updateBriefSection.parse([sectionId, input]);
    const updatePayload: Record<string, unknown> = {};
    if (input.label !== undefined) updatePayload.label = input.label;
    if (input.instruction_text !== undefined)
      updatePayload.instruction_text = input.instruction_text || null;
    if (input.position !== undefined) updatePayload.position = input.position;

    const { data, error } = await repository
      .from('brief_sections')
      .update(updatePayload)
      .eq('id', sectionId)
      .select('*')
      .single();

    if (error) throw error;
    return data as BriefSection;
  }

  async function deleteBriefSection(sectionId: string): Promise<void> {
    apiArguments.deleteBriefSection.parse([sectionId]);
    const { error } = await repository.from('brief_sections').delete().eq('id', sectionId);
    if (error) throw error;
  }

  // ── Brief Fields CRUD ────────────────────────────────────────────────────────

  async function createBriefField(input: CreateBriefFieldInput): Promise<BriefField> {
    apiArguments.createBriefField.parse([input]);
    const { data, error } = await repository
      .from('brief_fields')
      .insert({
        section_id: input.section_id,
        field_type: input.field_type,
        label: input.label,
        helper_text: input.helper_text || null,
        is_required: input.is_required ?? false,
        visibility: input.visibility ?? 'client_can_fill',
        value: input.value ?? null,
        position: input.position ?? 0,
      })
      .select('*')
      .single();

    if (error) throw error;
    return data as BriefField;
  }

  async function updateBriefField(
    fieldId: string,
    input: UpdateBriefFieldInput
  ): Promise<BriefField> {
    apiArguments.updateBriefField.parse([fieldId, input]);
    const updatePayload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (input.field_type !== undefined) updatePayload.field_type = input.field_type;
    if (input.label !== undefined) updatePayload.label = input.label;
    if (input.helper_text !== undefined) updatePayload.helper_text = input.helper_text || null;
    if (input.is_required !== undefined) updatePayload.is_required = input.is_required;
    if (input.visibility !== undefined) updatePayload.visibility = input.visibility;
    if (input.value !== undefined) updatePayload.value = input.value;
    if (input.position !== undefined) updatePayload.position = input.position;

    const { data, error } = await repository
      .from('brief_fields')
      .update(updatePayload)
      .eq('id', fieldId)
      .select('*')
      .single();

    if (error) throw error;
    return data as BriefField;
  }

  async function deleteBriefField(fieldId: string): Promise<void> {
    apiArguments.deleteBriefField.parse([fieldId]);
    const { error } = await repository.from('brief_fields').delete().eq('id', fieldId);
    if (error) throw error;
  }

  // ── Brief Submissions ────────────────────────────────────────────────────────

  async function fetchBriefSubmissions(briefId: string): Promise<BriefSubmission[]> {
    apiArguments.fetchBriefSubmissions.parse([briefId]);
    const { data, error } = await repository
      .from('brief_submissions')
      .select('*')
      .eq('brief_id', briefId)
      .order('submitted_at', { ascending: false });

    if (error) throw error;
    return (data || []) as BriefSubmission[];
  }

  // ── Brief Templates ──────────────────────────────────────────────────────────

  async function fetchWorkspaceBriefTemplates(workspaceId: string): Promise<BriefTemplate[]> {
    apiArguments.fetchWorkspaceBriefTemplates.parse([workspaceId]);
    const { data, error } = await repository
      .from('brief_templates')
      .select(
        `
        *,
        sections:brief_template_sections(
          *,
          fields:brief_template_fields(*)
        )
      `
      )
      .eq('workspace_id', workspaceId)
      .order('name', { ascending: true });

    if (error) throw error;
    return (data || []) as BriefTemplate[];
  }

  async function saveBriefAsTemplate(
    workspaceId: string,
    briefId: string,
    templateName: string,
    description?: string
  ): Promise<BriefTemplate> {
    [workspaceId, briefId, templateName, description] = apiArguments.saveBriefAsTemplate.parse([workspaceId, briefId, templateName, description]);
    const { data, error } = await repository.rpc('save_brief_as_template', {
      p_workspace_id: workspaceId,
      p_brief_id: briefId,
      p_name: templateName,
      p_description: description || null,
    });
    if (error) throw error;
    return data as BriefTemplate;
  }

  // ── RPC Procedures ───────────────────────────────────────────────────────────

  async function applyBriefTemplateRpc(briefId: string, templateId: string): Promise<void> {
    apiArguments.applyBriefTemplateRpc.parse([briefId, templateId]);
    const { error } = await repository.rpc('apply_brief_template', {
      p_brief_id: briefId,
      p_template_id: templateId,
    });

    if (error) throw error;
  }

  async function generateBriefShareLinkRpc(
    projectId: string
  ): Promise<{ link_id: string; raw_token?: string; is_existing: boolean; expires_at: string }> {
    apiArguments.generateBriefShareLinkRpc.parse([projectId]);
    const { data, error } = await repository.rpc('generate_brief_share_link', {
      p_project_id: projectId,
    });

    if (error) throw error;
    return data;
  }

  async function getPublicBriefIntakeRpc(token: string): Promise<PublicBriefIntakeData> {
    apiArguments.getPublicBriefIntakeRpc.parse([token]);
    const { data, error } = await repository.rpc('get_public_brief_intake', {
      p_token: token,
    });

    if (error) throw error;
    return data as PublicBriefIntakeData;
  }

  async function submitPublicBriefRpc(
    token: string,
    answers: Record<string, unknown>
  ): Promise<{ success: boolean; submission_id: string; submitted_at: string }> {
    apiArguments.submitPublicBriefRpc.parse([token, answers]);
    const { data, error } = await repository.rpc('submit_public_brief', {
      p_token: token,
      p_answers: answers,
    });

    if (error) throw error;
    return data;
  }

  async function applyBriefSubmissionReviewRpc(
    submissionId: string,
    acceptedFields: Array<{ field_id: string; value: unknown }>
  ): Promise<void> {
    apiArguments.applyBriefSubmissionReviewRpc.parse([submissionId, acceptedFields]);
    const { error } = await repository.rpc('apply_brief_submission_review', {
      p_submission_id: submissionId,
      p_accepted_fields: acceptedFields,
    });

    if (error) throw error;
  }
  return { fetchProjectBrief, createBriefSection, updateBriefSection, deleteBriefSection, createBriefField, updateBriefField, deleteBriefField, fetchBriefSubmissions, fetchWorkspaceBriefTemplates, saveBriefAsTemplate, applyBriefTemplateRpc, generateBriefShareLinkRpc, getPublicBriefIntakeRpc, submitPublicBriefRpc, applyBriefSubmissionReviewRpc };
}
