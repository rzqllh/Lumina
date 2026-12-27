import { apiArguments } from "../../../../src/features/catalog/schemas/api.schema";
import type { Service, CreateServiceInput, UpdateServiceInput } from "../../../../src/features/catalog/types/catalog-types";
import type { TrustedDataClient } from "../../db/repository";

export function createServicesApi(repository: TrustedDataClient) {
  async function fetchServices(
    workspaceId: string,
    activeOnly: boolean = false
  ): Promise<Service[]> {
    apiArguments.fetchServices.parse([workspaceId, activeOnly]);
    let query = repository.from('services').select('*').eq('workspace_id', workspaceId);

    if (activeOnly) {
      query = query.eq('is_active', true);
    }

    query = query.order('label', { ascending: true });

    const { data, error } = await query;
    if (error) throw error;
    return (data || []) as Service[];
  }

  async function fetchServiceById(workspaceId: string, serviceId: string): Promise<Service> {
    apiArguments.fetchServiceById.parse([workspaceId, serviceId]);
    const { data, error } = await repository
      .from('services')
      .select('*')
      .eq('workspace_id', workspaceId)
      .eq('id', serviceId)
      .single();

    if (error) throw error;
    return data as Service;
  }

  async function createService(input: CreateServiceInput): Promise<Service> {
    apiArguments.createService.parse([input]);
    const { data, error } = await repository
      .from('services')
      .insert({
        workspace_id: input.workspace_id,
        label: input.label,
        default_unit_price: input.default_unit_price ?? 0,
        description: input.description || null,
        is_active: input.is_active ?? true,
      })
      .select()
      .single();

    if (error) throw error;
    return data as Service;
  }

  async function updateService(
    workspaceId: string,
    serviceId: string,
    input: UpdateServiceInput
  ): Promise<Service> {
    apiArguments.updateService.parse([workspaceId, serviceId, input]);
    const { data, error } = await repository
      .from('services')
      .update({
        ...input,
        updated_at: new Date().toISOString(),
      })
      .eq('workspace_id', workspaceId)
      .eq('id', serviceId)
      .select()
      .single();

    if (error) throw error;
    return data as Service;
  }

  async function deleteService(workspaceId: string, serviceId: string): Promise<void> {
    apiArguments.deleteService.parse([workspaceId, serviceId]);
    const { error } = await repository
      .from('services')
      .delete()
      .eq('workspace_id', workspaceId)
      .eq('id', serviceId);

    if (error) throw error;
  }
  return { fetchServices, fetchServiceById, createService, updateService, deleteService };
}
