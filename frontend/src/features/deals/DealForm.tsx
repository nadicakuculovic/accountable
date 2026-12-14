import { useEffect, useEffectEvent } from 'react';
import { Group, NumberInput, Select, TextInput } from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { useForm } from '@mantine/form';
import { keys } from '../../api/keys';
import { FormDialog } from '../../components/FormDialog';
import { RecordSelect } from '../../components/RecordSelect';
import { todayString } from '../../lib/format';
import { changedFields, requiredName, serverFieldErrors } from '../../lib/forms';
import { notifyFailure, notifySaved } from '../../lib/notify';
import { STAGES, isClosed, usualProbability, type StageKey } from '../../lib/stages';
import { getContact, searchContacts } from '../contacts/api';
import { searchOrganizations } from '../organizations/api';
import { useSaveDeal, type Deal, type DealChanged, type DealInput } from './api';

type Ref = { id: number; name: string };

export type DealDefaults = {
  stage?: StageKey;
  organization?: Ref | null;
  contact?: Ref | null;
};

type Props = {
  opened: boolean;
  onClose: () => void;
  deal?: Deal | null;
  /** For a new deal: the stage, organization and contact to fill in. */
  defaults?: DealDefaults;
  onSaved?: (deal: DealChanged) => void;
};

type Values = {
  name: string;
  organization_id: number | null;
  organization_name: string | null;
  contact_id: number | null;
  contact_name: string | null;
  stage: StageKey;
  value: number | string;
  probability: number | string;
  close_date: string | null;
};

const MAX_VALUE = 1_000_000_000;

function valuesOf(deal?: Deal | null, defaults: DealDefaults = {}): Values {
  if (deal) {
    return {
      name: deal.name,
      organization_id: deal.organization_id,
      organization_name: deal.organization_name,
      contact_id: deal.contact_id,
      contact_name: deal.contact_name,
      stage: deal.stage,
      value: deal.value,
      probability: deal.probability,
      close_date: deal.close_date,
    };
  }
  const stage = defaults.stage ?? 'new';
  return {
    name: '',
    organization_id: defaults.organization?.id ?? null,
    organization_name: defaults.organization?.name ?? null,
    contact_id: defaults.contact?.id ?? null,
    contact_name: defaults.contact?.name ?? null,
    stage,
    value: '',
    probability: usualProbability(stage),
    close_date: isClosed(stage) ? todayString() : null,
  };
}

function toInput(values: Values): DealInput {
  return {
    name: values.name.trim(),
    organization_id: values.organization_id,
    contact_id: values.contact_id,
    stage: values.stage,
    value: Number(values.value),
    probability: Number(values.probability),
    close_date: values.close_date || null,
  };
}

export function DealForm({ opened, onClose, deal, defaults, onSaved }: Props) {
  const save = useSaveDeal();
  // A deal whose organization was deleted can be saved without one; otherwise it's required.
  const organizationRequired = !deal || deal.organization_id !== null;
  const form = useForm<Values>({
    mode: 'controlled',
    initialValues: valuesOf(deal, defaults),
    validate: {
      name: requiredName,
      organization_id: (value) =>
        organizationRequired && value === null ? 'Choose an organization' : null,
      value: (value) => {
        if (value === '' || value === null) return 'Enter a value';
        const number = Number(value);
        return Number.isInteger(number) && number >= 0 && number <= MAX_VALUE
          ? null
          : 'Enter a value from $0 to $1,000,000,000';
      },
      probability: (value) => {
        const number = Number(value);
        return value !== '' && Number.isInteger(number) && number >= 0 && number <= 100
          ? null
          : 'Enter a probability from 0% to 100%';
      },
    },
  });

  // Start afresh each time the dialog opens, so a cancelled edit doesn't linger. Reading the
  // props from an Effect Event keeps a parent's re-render from wiping what's being typed.
  const resetForm = useEffectEvent(() => {
    form.setValues(valuesOf(deal, defaults));
    form.clearErrors();
  });
  useEffect(() => {
    if (opened) resetForm();
  }, [opened, deal?.id]);

  const chooseStage = (stage: StageKey) => {
    form.setFieldValue('stage', stage);
    form.setFieldValue('probability', usualProbability(stage));
    if (isClosed(stage)) form.setFieldValue('close_date', todayString());
  };

  const chooseContact = async (id: number | null, label: string | null) => {
    form.setFieldValue('contact_id', id);
    form.setFieldValue('contact_name', label);
    if (id === null || form.getValues().organization_id !== null) return;
    // Picking a contact fills an empty organization.
    try {
      const contact = await getContact(id);
      if (contact.organization_id !== null && form.getValues().organization_id === null) {
        form.setFieldValue('organization_id', contact.organization_id);
        form.setFieldValue('organization_name', contact.organization_name);
        form.clearFieldError('organization_id');
      }
    } catch {
      // The organization stays empty; the person can choose it.
    }
  };

  const submit = form.onSubmit(async (values) => {
    const input = toInput(values);
    const body = deal ? changedFields(input, toInput(valuesOf(deal))) : input;
    try {
      const saved = await save.mutateAsync({ id: deal?.id, body });
      notifySaved(deal ? 'Deal saved' : 'Deal added');
      if (saved.new_customer) notifySaved(`${saved.new_customer.name} is now a customer.`);
      onSaved?.(saved);
      onClose();
    } catch (error) {
      const fieldErrors = serverFieldErrors(error);
      if (fieldErrors) form.setErrors(fieldErrors);
      else notifyFailure(error);
    }
  });

  const organization =
    form.values.organization_id !== null
      ? { id: form.values.organization_id, name: form.values.organization_name ?? '' }
      : null;

  return (
    <FormDialog
      opened={opened}
      onClose={onClose}
      title={deal ? 'Edit deal' : 'Add deal'}
      onSubmit={submit}
      saving={save.isPending}
    >
      <TextInput label="Name" withAsterisk data-autofocus {...form.getInputProps('name')} />
      <RecordSelect
        label="Organization"
        placeholder="Search organizations"
        required={organizationRequired}
        clearable={false}
        value={form.values.organization_id}
        valueLabel={form.values.organization_name}
        onChange={(id, label) => {
          form.setFieldValue('organization_id', id);
          form.setFieldValue('organization_name', label);
          form.clearFieldError('organization_id');
        }}
        search={searchOrganizations}
        searchKey={keys.organizations.search('deal-form')}
        error={form.errors.organization_id as string | undefined}
      />
      <RecordSelect
        label="Main contact"
        placeholder="Search contacts"
        value={form.values.contact_id}
        valueLabel={form.values.contact_name}
        onChange={chooseContact}
        search={(q) => searchContacts(q, organization)}
        searchKey={keys.contacts.search('deal-form', organization?.id)}
        error={form.errors.contact_id as string | undefined}
      />
      <Select
        label="Stage"
        withAsterisk
        data={STAGES.map((stage) => ({ value: stage.key, label: stage.name }))}
        value={form.values.stage}
        onChange={(value) => value && chooseStage(value as StageKey)}
        allowDeselect={false}
        error={form.errors.stage}
        comboboxProps={{ shadow: 'md' }}
      />
      <Group grow align="flex-start">
        <NumberInput
          label="Value"
          withAsterisk
          prefix="$"
          thousandSeparator=","
          allowDecimal={false}
          allowNegative={false}
          clampBehavior="none"
          hideControls
          {...form.getInputProps('value')}
        />
        <NumberInput
          label="Probability of close"
          withAsterisk
          suffix="%"
          allowDecimal={false}
          allowNegative={false}
          clampBehavior="none"
          min={0}
          max={100}
          {...form.getInputProps('probability')}
        />
      </Group>
      <DateInput
        label="Close date"
        valueFormat="MMM D, YYYY"
        clearable
        clearButtonProps={{ 'aria-label': 'Clear close date' }}
        placeholder="Pick a date"
        popoverProps={{ shadow: 'md' }}
        value={form.values.close_date}
        onChange={(value) => form.setFieldValue('close_date', value)}
        error={form.errors.close_date}
      />
    </FormDialog>
  );
}
