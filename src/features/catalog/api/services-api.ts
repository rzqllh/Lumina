import { apiArguments } from '../schemas/api.schema';
import { callDomain } from '@/lib/domain-client';
import type { Service, CreateServiceInput, UpdateServiceInput } from '../types/catalog-types';

export async function fetchServices(
  workspaceId: string,
  activeOnly: boolean = false
): Promise<Service[]> {
  const args = apiArguments.fetchServices.parse([workspaceId, activeOnly]);
  return callDomain<Service[]>("fetchServices", args);
}

export async function fetchServiceById(workspaceId: string, serviceId: string): Promise<Service> {
  const args = apiArguments.fetchServiceById.parse([workspaceId, serviceId]);
  return callDomain<Service>("fetchServiceById", args);
}

export async function createService(input: CreateServiceInput): Promise<Service> {
  const args = apiArguments.createService.parse([input]);
  return callDomain<Service>("createService", args);
}

export async function updateService(
  workspaceId: string,
  serviceId: string,
  input: UpdateServiceInput
): Promise<Service> {
  const args = apiArguments.updateService.parse([workspaceId, serviceId, input]);
  return callDomain<Service>("updateService", args);
}

export async function deleteService(workspaceId: string, serviceId: string): Promise<void> {
  const args = apiArguments.deleteService.parse([workspaceId, serviceId]);
  await callDomain<void>("deleteService", args);
}
