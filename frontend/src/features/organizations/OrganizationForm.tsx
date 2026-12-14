import { useEffect, useEffectEvent } from 'react';
import { Autocomplete, Textarea, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { FormDialog } from '../../components/FormDialog';
import {
  changedFields,
  maxLength,
  requiredName,
  serverFieldErrors,
  textOrNull,
} from '../../lib/forms';
import { notifyFailure, notifySaved } from '../../lib/notify';
import {
  useIndustries,
  useSaveOrganization,
  type Organization,
  type OrganizationInput,
} from './api';

type Props = {
  opened: boolean;
  onClose: () => void;
  organization?: Organization | null;
  onSaved?: (organization: Organization) => void;
};

type Values = { name: string; website: string; industry: string; notes: string };

function valuesOf(organization?: Organization | null): Values {
  return {
    name: organization?.name ?? '',
    website: organization?.website ?? '',
    industry: organization?.industry ?? '',
    notes: organization?.notes ?? '',
  };
}

function toInput(values: Values): OrganizationInput {
  return {
    name: values.name.trim(),
    website: textOrNull(values.website),
    industry: textOrNull(values.industry),
    notes: textOrNull(values.notes),
  };
}

export function OrganizationForm({ opened, onClose, organization, onSaved }: Props) {
  const save = useSaveOrganization();
  const industries = useIndustries(opened);
  const form = useForm<Values>({
    mode: 'controlled',
    initialValues: valuesOf(organization),
    validate: {
      name: requiredName,
      website: maxLength(500),
      industry: maxLength(100),
      notes: maxLength(5000),
    },
  });

  // Start afresh each time the dialog opens, so a cancelled edit doesn't linger. Reading the
  // props from an Effect Event keeps a parent's re-render from wiping what's being typed.
  const resetForm = useEffectEvent(() => {
    form.setValues(valuesOf(organization));
    form.resetDirty(valuesOf(organization));
    form.clearErrors();
  });
  useEffect(() => {
    if (opened) resetForm();
  }, [opened, organization?.id]);

  const submit = form.onSubmit(async (values) => {
    const input = toInput(values);
    const body = organization ? changedFields(input, toInput(valuesOf(organization))) : input;
    try {
      const saved = await save.mutateAsync({ id: organization?.id, body });
      notifySaved(organization ? 'Organization saved' : 'Organization added');
      onSaved?.(saved);
      onClose();
    } catch (error) {
      const fieldErrors = serverFieldErrors(error);
      if (fieldErrors) form.setErrors(fieldErrors);
      else notifyFailure(error);
    }
  });

  return (
    <FormDialog
      opened={opened}
      onClose={onClose}
      title={organization ? 'Edit organization' : 'Add organization'}
      onSubmit={submit}
      saving={save.isPending}
    >
      <TextInput label="Name" withAsterisk data-autofocus {...form.getInputProps('name')} />
      <Autocomplete
        label="Industry"
        data={industries.data ?? []}
        placeholder="Such as Software or Retail"
        comboboxProps={{ shadow: 'md' }}
        {...form.getInputProps('industry')}
      />
      <TextInput label="Website" placeholder="www.example.com" {...form.getInputProps('website')} />
      <Textarea label="Notes" autosize minRows={3} maxRows={8} {...form.getInputProps('notes')} />
    </FormDialog>
  );
}
