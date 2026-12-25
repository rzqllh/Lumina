import { apiArguments } from '../schemas/api.schema';
import { callDomain } from '@/lib/domain-client';
import type { Brief, BriefSection, BriefField, BriefSubmission, BriefTemplate, CreateBriefSectionInput, UpdateBriefSectionInput, CreateBriefFieldInput, UpdateBriefFieldInput, PublicBriefIntakeData } from '../types';

export async function fetchProjectBrief(
  workspaceId: string,
  projectId: string
): Promise<Brief | null> {
  const args = apiArguments.fetchProjectBrief.parse([workspaceId, projectId]);
  return callDomain<Brief | null>("fetchProjectBrief", args);
}

export async function createBriefSection(input: CreateBriefSectionInput): Promise<BriefSection> {
  const args = apiArguments.createBriefSection.parse([input]);
  return callDomain<BriefSection>("createBriefSection", args);
}

export async function updateBriefSection(
  sectionId: string,
  input: UpdateBriefSectionInput
): Promise<BriefSection> {
  const args = apiArguments.updateBriefSection.parse([sectionId, input]);
  return callDomain<BriefSection>("updateBriefSection", args);
}

export async function deleteBriefSection(sectionId: string): Promise<void> {
  const args = apiArguments.deleteBriefSection.parse([sectionId]);
  await callDomain<void>("deleteBriefSection", args);
}

export async function createBriefField(input: CreateBriefFieldInput): Promise<BriefField> {
  const args = apiArguments.createBriefField.parse([input]);
  return callDomain<BriefField>("createBriefField", args);
}

export async function updateBriefField(
  fieldId: string,
  input: UpdateBriefFieldInput
): Promise<BriefField> {
  const args = apiArguments.updateBriefField.parse([fieldId, input]);
  return callDomain<BriefField>("updateBriefField", args);
}

export async function deleteBriefField(fieldId: string): Promise<void> {
  const args = apiArguments.deleteBriefField.parse([fieldId]);
  await callDomain<void>("deleteBriefField", args);
}

export async function fetchBriefSubmissions(briefId: string): Promise<BriefSubmission[]> {
  const args = apiArguments.fetchBriefSubmissions.parse([briefId]);
  return callDomain<BriefSubmission[]>("fetchBriefSubmissions", args);
}

export async function fetchWorkspaceBriefTemplates(workspaceId: string): Promise<BriefTemplate[]> {
  const args = apiArguments.fetchWorkspaceBriefTemplates.parse([workspaceId]);
  return callDomain<BriefTemplate[]>("fetchWorkspaceBriefTemplates", args);
}

export async function saveBriefAsTemplate(
  workspaceId: string,
  briefId: string,
  templateName: string,
  description?: string
): Promise<BriefTemplate> {
  const args = apiArguments.saveBriefAsTemplate.parse([workspaceId, briefId, templateName, description]);
  return callDomain<BriefTemplate>("saveBriefAsTemplate", args);
}

export async function applyBriefTemplateRpc(briefId: string, templateId: string): Promise<void> {
  const args = apiArguments.applyBriefTemplateRpc.parse([briefId, templateId]);
  await callDomain<void>("applyBriefTemplateRpc", args);
}

export async function generateBriefShareLinkRpc(
  projectId: string
): Promise<{ link_id: string; raw_token?: string; is_existing: boolean; expires_at: string }> {
  const args = apiArguments.generateBriefShareLinkRpc.parse([projectId]);
  return callDomain<{ link_id: string; raw_token?: string; is_existing: boolean; expires_at: string }>("generateBriefShareLinkRpc", args);
}

export async function getPublicBriefIntakeRpc(token: string): Promise<PublicBriefIntakeData> {
  const args = apiArguments.getPublicBriefIntakeRpc.parse([token]);
  return callDomain<PublicBriefIntakeData>("getPublicBriefIntakeRpc", args);
}

export async function submitPublicBriefRpc(
  token: string,
  answers: Record<string, unknown>
): Promise<{ success: boolean; submission_id: string; submitted_at: string }> {
  const args = apiArguments.submitPublicBriefRpc.parse([token, answers]);
  return callDomain<{ success: boolean; submission_id: string; submitted_at: string }>("submitPublicBriefRpc", args);
}

export async function applyBriefSubmissionReviewRpc(
  submissionId: string,
  acceptedFields: Array<{ field_id: string; value: unknown }>
): Promise<void> {
  const args = apiArguments.applyBriefSubmissionReviewRpc.parse([submissionId, acceptedFields]);
  await callDomain<void>("applyBriefSubmissionReviewRpc", args);
}
