import { apiArguments } from "../../../../src/features/projects/schemas/api.schema";
import type {
  Project,
  ProjectWithClient,
  CreateProjectInput,
  UpdateProjectInput,
} from "../../../../src/features/projects/types/project-types";
import type { TrustedDataClient } from "../../db/repository";

export function createProjectsApi(repository: TrustedDataClient) {
  async function fetchProjects(
    workspaceId: string,
    statusFilter?: string
  ): Promise<ProjectWithClient[]> {
    apiArguments.fetchProjects.parse([workspaceId, statusFilter]);
    let query = repository
      .from('projects')
      .select('*, client:clients(id, display_name, client_type, custom_type_label, email, phone)')
      .eq('workspace_id', workspaceId);

    if (statusFilter && statusFilter !== 'all') {
      query = query.eq('status', statusFilter);
    }

    query = query.order('updated_at', { ascending: false });

    const { data, error } = await query;
    if (error) throw error;
    return (data || []) as unknown as ProjectWithClient[];
  }

  async function fetchProjectById(
    workspaceId: string,
    projectId: string
  ): Promise<ProjectWithClient> {
    apiArguments.fetchProjectById.parse([workspaceId, projectId]);
    const { data, error } = await repository
      .from('projects')
      .select('*, client:clients(id, display_name, client_type, custom_type_label, email, phone)')
      .eq('workspace_id', workspaceId)
      .eq('id', projectId)
      .single();

    if (error) throw error;
    return data as unknown as ProjectWithClient;
  }

  async function createProject(input: CreateProjectInput): Promise<Project> {
    apiArguments.createProject.parse([input]);
    const { data, error } = await repository
      .from('projects')
      .insert({
        workspace_id: input.workspace_id,
        client_id: input.client_id,
        title: input.title,
        project_number: input.project_number || null,
        status: input.status || 'active',
        currency: input.currency || 'IDR',
      })
      .select()
      .single();

    if (error) throw error;
    return data as Project;
  }

  async function updateProject(
    workspaceId: string,
    projectId: string,
    input: UpdateProjectInput
  ): Promise<Project> {
    apiArguments.updateProject.parse([workspaceId, projectId, input]);
    const { data, error } = await repository
      .from('projects')
      .update({
        ...input,
        updated_at: new Date().toISOString(),
      })
      .eq('workspace_id', workspaceId)
      .eq('id', projectId)
      .select()
      .single();

    if (error) throw error;
    return data as Project;
  }

  async function deleteProject(workspaceId: string, projectId: string): Promise<void> {
    apiArguments.deleteProject.parse([workspaceId, projectId]);
    const { error } = await repository
      .from('projects')
      .delete()
      .eq('workspace_id', workspaceId)
      .eq('id', projectId);

    if (error) throw error;
  }
  return { fetchProjects, fetchProjectById, createProject, updateProject, deleteProject };
}
