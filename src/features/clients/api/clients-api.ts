import { apiArguments } from '../schemas/api.schema';
import { callDomain } from '@/lib/domain-client';
import type { Client, ClientListItem, ClientWithContacts, ClientContact, CreateClientInput, UpdateClientInput, CreateContactInput, UpdateContactInput } from '../types/client-types';

export async function fetchClients(
  workspaceId: string,
  includeArchived = false
): Promise<ClientListItem[]> {
  const args = apiArguments.fetchClients.parse([workspaceId, includeArchived]);
  return callDomain<ClientListItem[]>("fetchClients", args);
}

export async function fetchClientById(
  workspaceId: string,
  clientId: string
): Promise<ClientWithContacts> {
  const args = apiArguments.fetchClientById.parse([workspaceId, clientId]);
  return callDomain<ClientWithContacts>("fetchClientById", args);
}

export async function createClient(input: CreateClientInput): Promise<Client> {
  const args = apiArguments.createClient.parse([input]);
  return callDomain<Client>("createClient", args);
}

export async function updateClient(
  workspaceId: string,
  clientId: string,
  input: UpdateClientInput
): Promise<Client> {
  const args = apiArguments.updateClient.parse([workspaceId, clientId, input]);
  return callDomain<Client>("updateClient", args);
}

export async function deleteClient(workspaceId: string, clientId: string): Promise<void> {
  const args = apiArguments.deleteClient.parse([workspaceId, clientId]);
  await callDomain<void>("deleteClient", args);
}

export async function createContact(input: CreateContactInput): Promise<ClientContact> {
  const args = apiArguments.createContact.parse([input]);
  return callDomain<ClientContact>("createContact", args);
}

export async function updateContact(
  workspaceId: string,
  clientId: string,
  contactId: string,
  input: UpdateContactInput
): Promise<ClientContact> {
  const args = apiArguments.updateContact.parse([workspaceId, clientId, contactId, input]);
  return callDomain<ClientContact>("updateContact", args);
}

export async function deleteContact(workspaceId: string, contactId: string): Promise<void> {
  const args = apiArguments.deleteContact.parse([workspaceId, contactId]);
  await callDomain<void>("deleteContact", args);
}
