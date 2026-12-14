import { useEffect, useEffectEvent, useMemo, useState } from 'react';
import {
  Button,
  Checkbox,
  Group,
  Input,
  SegmentedControl,
  Select,
  Stack,
  Textarea,
} from '@mantine/core';
import { DateInput, DateTimePicker } from '@mantine/dates';
import { useForm, type UseFormReturnType } from '@mantine/form';
import dayjs from 'dayjs';
import { FormDialog } from '../../components/FormDialog';
import { changedFields, maxLength, serverFieldErrors } from '../../lib/forms';
import { notifyFailure, notifySaved } from '../../lib/notify';
import { useDeals } from '../deals/api';
import {
  useLogActivity,
  useUpdateActivity,
  type Activity,
  type ActivityInput,
  type ActivityUpdate,
  type LoggedType,
  type TimelineScope,
} from './api';

type Values = {
  type: LoggedType;
  description: string;
  /** Local time, as YYYY-MM-DD HH:mm:ss */
  occurred_at: string;
  follow_up_date: string | null;
  deal_id: string | null;
  done: boolean;
};

const LOCAL = 'YYYY-MM-DD HH:mm:ss';

export const TYPE_OPTIONS: { value: LoggedType; label: string }[] = [
  { value: 'note', label: 'Note' },
  { value: 'call', label: 'Call' },
  { value: 'email', label: 'Email' },
];

const describe = maxLength(5000);
const validate = {
  description: (value: string) => (value.trim() ? describe(value) : 'Enter a description'),
  occurred_at: (value: string) => (value ? null : 'Enter when it happened'),
};

// dayjs reads YYYY-MM-DDTHH:mm:ss as local time without any plugin.
const toServerTime = (local: string) => dayjs(local.replace(' ', 'T')).toISOString();
const dealId = (value: string | null) => (value ? Number(value) : null);

/** The deals a contact is the main contact for: the only deals an activity on them can be tied to. */
function DealChoice({ form, contactId }: { form: UseFormReturnType<Values>; contactId: number }) {
  const deals = useDeals({ contact_id: contactId, sort: 'name', page_size: 100 });
  const data = (deals.data?.items ?? []).map((deal) => ({
    value: String(deal.id),
    label: deal.name,
  }));
  return (
    <Select
      label="Deal"
      description="Tie it to one of their deals, and it shows on the deal's timeline too."
      placeholder={
        deals.isLoading
          ? 'Loading deals…'
          : data.length
            ? 'Not tied to a deal'
            : 'They have no deals'
      }
      data={data}
      clearable
      searchable
      disabled={!deals.isLoading && data.length === 0}
      nothingFoundMessage="No deals match"
      {...form.getInputProps('deal_id')}
    />
  );
}

type FieldsProps = {
  form: UseFormReturnType<Values>;
  /** On a contact's activity: whose deals it can be tied to. */
  dealsOf?: number;
  /** On a deal's page: the main contact, whose timeline it will also show on. */
  mainContact?: { name: string } | null;
  showDone?: boolean;
};

function ActivityFields({ form, dealsOf, mainContact, showDone }: FieldsProps) {
  return (
    <>
      <Input.Wrapper label="Type">
        <SegmentedControl
          fullWidth
          radius={10}
          aria-label="Type"
          data={TYPE_OPTIONS}
          value={form.values.type}
          onChange={(value) => form.setFieldValue('type', value as LoggedType)}
        />
      </Input.Wrapper>
      <Textarea
        label="Description"
        withAsterisk
        autosize
        minRows={2}
        maxRows={8}
        data-autofocus
        {...form.getInputProps('description')}
      />
      <Group grow align="flex-start">
        <DateTimePicker
          label="When it happened"
          withAsterisk
          valueFormat="MMM D, YYYY, h:mm A"
          {...form.getInputProps('occurred_at')}
        />
        <DateInput
          label="Follow-up date"
          valueFormat="MMM D, YYYY"
          clearable
          clearButtonProps={{ 'aria-label': 'Clear follow-up date' }}
          placeholder="None"
          {...form.getInputProps('follow_up_date')}
        />
      </Group>
      {showDone && form.values.follow_up_date ? (
        <Checkbox label="Done" {...form.getInputProps('done', { type: 'checkbox' })} />
      ) : null}
      {dealsOf !== undefined ? <DealChoice form={form} contactId={dealsOf} /> : null}
      {mainContact !== undefined ? (
        <p className="form-note">
          {mainContact
            ? `This will also show on ${mainContact.name}'s timeline, as the deal's main contact.`
            : "This deal has no main contact, so this shows only on the deal's timeline."}
        </p>
      ) : null}
    </>
  );
}

/** "Log activity": the small form above a timeline. */
export function ActivityForm({ scope, onClose }: { scope: TimelineScope; onClose: () => void }) {
  const log = useLogActivity();
  const openedAt = useMemo(() => dayjs().format(LOCAL), []);
  const form = useForm<Values>({
    initialValues: {
      type: 'note',
      description: '',
      occurred_at: openedAt,
      follow_up_date: null,
      deal_id: null,
      done: false,
    },
    validate,
  });

  const submit = form.onSubmit(async (values) => {
    const body: ActivityInput =
      scope.kind === 'contact'
        ? {
            logged_on: 'contact',
            contact_id: scope.contactId,
            deal_id: dealId(values.deal_id),
            type: values.type,
            description: values.description.trim(),
            follow_up_date: values.follow_up_date,
          }
        : {
            logged_on: 'deal',
            deal_id: scope.dealId,
            type: values.type,
            description: values.description.trim(),
            follow_up_date: values.follow_up_date,
          };
    // Left at its default, the time is when it's saved rather than when the form opened.
    if (values.occurred_at !== openedAt) body.occurred_at = toServerTime(values.occurred_at);
    try {
      await log.mutateAsync(body);
      notifySaved('Activity logged');
      onClose();
    } catch (error) {
      const fieldErrors = serverFieldErrors(error);
      if (fieldErrors) form.setErrors(fieldErrors);
      else notifyFailure(error);
    }
  });

  return (
    <form className="log-form" aria-label="Log activity" onSubmit={submit} noValidate>
      <Stack gap="md">
        <ActivityFields
          form={form}
          dealsOf={scope.kind === 'contact' ? scope.contactId : undefined}
          mainContact={scope.kind === 'deal' ? scope.mainContact : undefined}
        />
      </Stack>
      <Group justify="flex-end" gap="sm" mt="lg">
        <Button variant="default" onClick={onClose} disabled={log.isPending}>
          Cancel
        </Button>
        <Button type="submit" loading={log.isPending}>
          Save
        </Button>
      </Group>
    </form>
  );
}

function valuesOf(activity: Activity): Values {
  return {
    type: activity.type === 'stage_change' ? 'note' : activity.type,
    description: activity.description,
    occurred_at: dayjs(activity.occurred_at).format(LOCAL),
    follow_up_date: activity.follow_up_date,
    deal_id: activity.deal_id ? String(activity.deal_id) : null,
    done: activity.done,
  };
}

function EditActivityForm({
  activity,
  opened,
  onClose,
}: {
  activity: Activity;
  opened: boolean;
  onClose: () => void;
}) {
  const update = useUpdateActivity();
  const initial = useMemo(() => valuesOf(activity), [activity]);
  const form = useForm<Values>({ initialValues: initial, validate });

  // Reset each time the dialog opens, so a cancelled edit doesn't linger.
  const resetForm = useEffectEvent(() => form.reset());
  useEffect(() => {
    if (opened) resetForm();
  }, [opened]);

  const submit = form.onSubmit(async (values) => {
    const changes = changedFields({ ...values, description: values.description.trim() }, initial);
    const body: ActivityUpdate = {};
    if (changes.type) body.type = changes.type;
    if (changes.description !== undefined) body.description = changes.description;
    if (changes.occurred_at) body.occurred_at = toServerTime(changes.occurred_at);
    if ('follow_up_date' in changes) body.follow_up_date = changes.follow_up_date ?? null;
    if ('done' in changes) body.done = changes.done;
    if ('deal_id' in changes && activity.logged_on === 'contact')
      body.deal_id = dealId(changes.deal_id ?? null);
    try {
      if (Object.keys(body).length > 0) await update.mutateAsync({ id: activity.id, body });
      notifySaved('Activity saved');
      onClose();
    } catch (error) {
      const fieldErrors = serverFieldErrors(error);
      if (fieldErrors) form.setErrors(fieldErrors);
      else notifyFailure(error);
    }
  });

  const typeName =
    TYPE_OPTIONS.find((option) => option.value === initial.type)?.label.toLowerCase() ?? 'activity';
  return (
    <FormDialog
      opened={opened}
      onClose={onClose}
      title={`Edit ${typeName}`}
      onSubmit={submit}
      saving={update.isPending}
    >
      <ActivityFields
        form={form}
        dealsOf={
          activity.logged_on === 'contact' && activity.contact_id ? activity.contact_id : undefined
        }
        showDone
      />
    </FormDialog>
  );
}

/** Editing opens in a dialog. The record it was logged on can't change. */
export function EditActivityDialog({
  activity,
  onClose,
}: {
  activity: Activity | null;
  onClose: () => void;
}) {
  // Keep the last activity while the dialog animates closed.
  const shown = useLastDefined(activity);
  if (!shown) return null;
  return (
    <EditActivityForm
      key={`${shown.id}:${shown.updated_at}`}
      activity={shown}
      opened={activity !== null}
      onClose={onClose}
    />
  );
}

function useLastDefined<T>(value: T | null): T | null {
  const [last, setLast] = useState(value);
  if (value !== null && value !== last) setLast(value);
  return value ?? last;
}
