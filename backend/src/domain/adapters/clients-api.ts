import { apiArguments } from "../../../../src/features/clients/schemas/api.schema";
import type {
  Client,
  ClientListItem,
  ClientWithContacts,
  ClientContact,
  CreateClientInput,
  UpdateClientInput,
  CreateContactInput,
  UpdateContactInput,
} from "../../../../src/features/clients/types/client-types";
import type { TrustedDataClient } from "../../db/repository";

export function createClientsApi(repository: TrustedDataClient) {
  async function fetchClients(
    workspaceId: string,
    includeArchived = false
  ): Promise<ClientListItem[]> {
    apiArguments.fetchClients.parse([workspaceId, includeArchived]);
    let query = repository
      .from('clients')
      .select('*, contacts:client_contacts(id, is_primary)')
      .eq('workspace_id', workspaceId);

    if (!includeArchived) {
      query = query.eq('is_archived', false);
    }

    query = query.order('updated_at', { ascending: false });

    const { data, error } = await query;
    if (error) throw error;
    return (data || []) as ClientListItem[];
  }

  async function fetchClientById(
    workspaceId: string,
    clientId: string
  ): Promise<ClientWithContacts> {
    apiArguments.fetchClientById.parse([workspaceId, clientId]);
    const { data: client, error: clientError } = await repository
      .from('clients')
      .select('*')
      .eq('workspace_id', workspaceId)
      .eq('id', clientId)
      .single();

    if (clientError) throw clientError;

    const { data: contacts, error: contactsError } = await repository
      .from('client_contacts')
      .select('*')
      .eq('workspace_id', workspaceId)
      .eq('client_id', clientId)
      .order('is_primary', { ascending: false })
      .order('created_at', { ascending: true });

    if (contactsError) throw contactsError;

    return {
      ...(client as Client),
      contacts: (contacts || []) as ClientContact[],
    };
  }

  async function createClient(input: CreateClientInput): Promise<Client> {
    [input] = apiArguments.createClient.parse([input]);
    const { data, error } = await repository
      .from('clients')
      .insert({
        workspace_id: input.workspace_id,
        display_name: input.display_name,
        client_type: input.client_type || 'individual',
        custom_type_label: input.custom_type_label || null,
        email: input.email || null,
        phone: input.phone || null,
        notes: input.notes || null,
      })
      .select()
      .single();

    if (error) throw error;
    return data as Client;
  }

  async function updateClient(
    workspaceId: string,
    clientId: string,
    input: UpdateClientInput
  ): Promise<Client> {
    [workspaceId, clientId, input] = apiArguments.updateClient.parse([workspaceId, clientId, input]);
    const { data, error } = await repository
      .from('clients')
      .update({
        ...input,
        updated_at: new Date().toISOString(),
      })
      .eq('workspace_id', workspaceId)
      .eq('id', clientId)
      .select()
      .single();

    if (error) throw error;
    return data as Client;
  }

  async function deleteClient(workspaceId: string, clientId: string): Promise<void> {
    apiArguments.deleteClient.parse([workspaceId, clientId]);
    const { error } = await repository
      .from('clients')
      .delete()
      .eq('workspace_id', workspaceId)
      .eq('id', clientId);

    if (error) throw error;
  }

  async function createContact(input: CreateContactInput): Promise<ClientContact> {
    [input] = apiArguments.createContact.parse([input]);
    const { data, error } = await repository.rpc("create_contact", { input });
    if (error) throw error;
    return data as ClientContact;
  }

  async function updateContact(
    workspaceId: string,
    clientId: string,
    contactId: string,
    input: UpdateContactInput
  ): Promise<ClientContact> {
    [workspaceId, clientId, contactId, input] = apiArguments.updateContact.parse([workspaceId, clientId, contactId, input]);
    const { data, error } = await repository.rpc("update_contact", { workspaceId, clientId, contactId, input });
    if (error) throw error;
    return data as ClientContact;
  }

  async function deleteContact(workspaceId: string, contactId: string): Promise<void> {
    apiArguments.deleteContact.parse([workspaceId, contactId]);
    const { error } = await repository
      .from('client_contacts')
      .delete()
      .eq('workspace_id', workspaceId)
      .eq('id', contactId);

    if (error) throw error;
  }
  return { fetchClients, fetchClientById, createClient, updateClient, deleteClient, createContact, updateContact, deleteContact };
}
