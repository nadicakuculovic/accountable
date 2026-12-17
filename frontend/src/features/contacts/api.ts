import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type Page } from '../../api/client';
import { keys, refresh, refreshes } from '../../api/keys';
import type { Changed } from '../../components/AddedChanged';
import type { OptionGroup } from '../../components/RecordSelect';
import type { Status } from '../../lib/stages';

export type Contact = {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  organization_name: string | null;
  status: Status;
  created_at: string;
  updated_at: string;
};

export type ContactDetail = Contact &
  Changed & {
    deal_count: number;
    logged_activity_count: number;
  };

export type ContactInput = {
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  status: Status;
};

const BASE = '/api/contacts';

export const listContacts = (params: Record<string, string | number>) =>
  api<Page<Contact>>(BASE, { params });
export const getContact = (id: number) => api<ContactDetail>(`${BASE}/${id}`);
export const createContact = (body: ContactInput) =>
  api<ContactDetail>(BASE, { method: 'POST', body });
export const updateContact = (id: number, body: Partial<ContactInput>) =>
  api<ContactDetail>(`${BASE}/${id}`, { method: 'PATCH', body });
export const deleteContact = (id: number) => api<void>(`${BASE}/${id}`, { method: 'DELETE' });

/** Matching contacts. With an organization, its contacts are listed first. */
export async function searchContacts(
  q: string,
  organization?: { id: number; name: string } | null,
): Promise<OptionGroup[]> {
  const toOption = (contact: Contact) => ({
    value: String(contact.id),
    label: contact.name,
  });
  if (!organization) {
    const page = await listContacts({ q, page_size: 25 });
    return [{ group: '', items: page.items.map(toOption) }];
  }
  const [theirs, everyone] = await Promise.all([
    listContacts({ q, organization_id: organization.id, page_size: 25 }),
    listContacts({ q, page_size: 25 }),
  ]);
  const firstIds = new Set(theirs.items.map((contact) => contact.id));
  return [
    { group: organization.name, items: theirs.items.map(toOption) },
    {
      group: 'Other contacts',
      items: everyone.items.filter((contact) => !firstIds.has(contact.id)).map(toOption),
    },
  ];
}

export function useContacts(params: Record<string, string | number>, enabled = true) {
  return useQuery({
    queryKey: keys.contacts.list(params),
    queryFn: () => listContacts(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/** Turn it off (enabled false) just before deleting the record, so nothing refetches it. */
export function useContact(id: number, enabled = true) {
  return useQuery({
    queryKey: keys.contacts.detail(id),
    queryFn: () => getContact(id),
    enabled: enabled && Number.isInteger(id),
  });
}

export function useSaveContact() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: Partial<ContactInput> }) =>
      id ? updateContact(id, body) : createContact(body as ContactInput),
    onSuccess: () => refresh(queryClient, refreshes.contactSaved),
  });
}

export function useDeleteContact() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteContact,
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: keys.contacts.detail(id) });
      return refresh(queryClient, refreshes.contactDeleted);
    },
  });
}
