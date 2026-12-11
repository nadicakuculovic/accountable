import { useEffect } from 'react';
import { Input, SegmentedControl, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { keys } from '../../api/keys';
import { FormDialog } from '../../components/FormDialog';
import { RecordSelect } from '../../components/RecordSelect';
import { changedFields, maxLength, optionalEmail, requiredName, serverFieldErrors, textOrNull } from '../../lib/forms';
import { notifyFailure, notifySaved } from '../../lib/notify';
import { STATUSES, type Status } from '../../lib/stages';
import { searchOrganizations } from '../organizations/api';
import { useSaveContact, type Contact, type ContactDetail, type ContactInput } from './api';

type Props = {
  opened: boolean;
  onClose: () => void;
  contact?: Contact | null;
  /** For a new contact: the organization to fill in. */
  organization?: { id: number; name: string } | null;
  onSaved?: (contact: ContactDetail) => void;
};

type Values = {
  name: string;
  email: string;
  phone: string;
  job_title: string;
  organization_id: number | null;
  organization_name: string | null;
  status: Status;
};

function valuesOf(contact?: Contact | null, organization?: { id: number; name: string } | null): Values {
  return {
    name: contact?.name ?? '',
    email: contact?.email ?? '',
    phone: contact?.phone ?? '',
    job_title: contact?.job_title ?? '',
    organization_id: contact ? contact.organization_id : (organization?.id ?? null),
    organization_name: contact ? contact.organization_name : (organization?.name ?? null),
    status: contact?.status ?? 'lead',
  };
}

function toInput(values: Values): ContactInput {
  return {
    name: values.name.trim(),
    email: textOrNull(values.email),
    phone: textOrNull(values.phone),
    job_title: textOrNull(values.job_title),
    organization_id: values.organization_id,
    status: values.status,
  };
}

export function ContactForm({ opened, onClose, contact, organization, onSaved }: Props) {
  const save = useSaveContact();
  const form = useForm<Values>({
    mode: 'controlled',
    initialValues: valuesOf(contact, organization),
    validate: {
      name: requiredName,
      email: optionalEmail,
      phone: maxLength(50),
      job_title: maxLength(200),
    },
  });

  useEffect(() => {
    if (opened) {
      form.setValues(valuesOf(contact, organization));
      form.clearErrors();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, contact?.id]);

  const submit = form.onSubmit(async (values) => {
    const input = toInput(values);
    const body = contact ? changedFields(input, toInput(valuesOf(contact))) : input;
    try {
      const saved = await save.mutateAsync({ id: contact?.id, body });
      notifySaved(contact ? 'Contact saved' : 'Contact added');
      onSaved?.(saved);
      onClose();
    } catch (error) {
      const fieldErrors = serverFieldErrors(error);
      if (fieldErrors) form.setErrors(fieldErrors);
      else notifyFailure(error);
    }
  });

  return (
    <FormDialog opened={opened} onClose={onClose} title={contact ? 'Edit contact' : 'Add contact'} onSubmit={submit} saving={save.isPending}>
      <TextInput label="Name" withAsterisk data-autofocus {...form.getInputProps('name')} />
      <Input.Wrapper label="Status">
        <SegmentedControl
          fullWidth
          radius={10}
          data={STATUSES.map((status) => ({ value: status.key, label: status.name }))}
          value={form.values.status}
          onChange={(value) => form.setFieldValue('status', value as Status)}
          aria-label="Status"
        />
      </Input.Wrapper>
      <RecordSelect
        label="Organization"
        placeholder="Search organizations"
        value={form.values.organization_id}
        valueLabel={form.values.organization_name}
        onChange={(id, label) => {
          form.setFieldValue('organization_id', id);
          form.setFieldValue('organization_name', label);
        }}
        search={searchOrganizations}
        searchKey={keys.organizations.search('select')}
        error={form.errors.organization_id as string | undefined}
      />
      <TextInput label="Job title" {...form.getInputProps('job_title')} />
      <TextInput label="Email" type="email" {...form.getInputProps('email')} />
      <TextInput label="Phone" {...form.getInputProps('phone')} />
    </FormDialog>
  );
}
