import { useId } from 'react';
import { Button, PasswordInput, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useMutation } from '@tanstack/react-query';
import { ApiError } from '../../api/client';
import { Logo } from '../../components/Logo';
import type { Teammate } from './api';
import { initialsOf } from './initials';
import {
  SignInError,
  type PasswordCredentials,
  type Session,
  type StartedSession,
  type TeammateCredentials,
} from './session';
import './auth.css';

const FALLBACK_MESSAGE = 'That didn’t work. Try again.';

/** The sign-in errors come in plain words already; anything else gets a plain fallback. */
function messageOf(error: unknown): string {
  return error instanceof SignInError || error instanceof ApiError
    ? error.message
    : FALLBACK_MESSAGE;
}

function Failure({ error }: { error: unknown }) {
  return error ? (
    <p className="signin-error" role="alert">
      {messageOf(error)}
    </p>
  ) : null;
}

function PasswordSignIn({ session }: { session: Session<PasswordCredentials> }) {
  const signIn = useMutation({
    mutationFn: (credentials: PasswordCredentials) => session.signIn(credentials),
  });
  const form = useForm({
    mode: 'uncontrolled',
    initialValues: { email: '', password: '' },
    validate: {
      email: (value) => (value.trim() ? null : 'Enter your email'),
      password: (value) => (value ? null : 'Enter your password'),
    },
  });
  const submit = form.onSubmit(({ email, password }) =>
    signIn.mutate({ email: email.trim(), password }),
  );

  return (
    <form className="signin-form" onSubmit={submit} noValidate>
      <TextInput
        label="Email"
        type="email"
        autoComplete="email"
        key={form.key('email')}
        {...form.getInputProps('email')}
      />
      <PasswordInput
        label="Password"
        autoComplete="current-password"
        key={form.key('password')}
        {...form.getInputProps('password')}
      />
      <Failure error={signIn.error} />
      <Button type="submit" fullWidth loading={signIn.isPending}>
        Sign in
      </Button>
      <p className="signin-note">No account? Ask whoever runs Accountable to add you.</p>
    </form>
  );
}

function TeammateSignIn({
  teammates,
  session,
}: {
  teammates: Teammate[];
  session: Session<TeammateCredentials>;
}) {
  const labelId = useId();
  const signIn = useMutation({
    mutationFn: (teammateId: string) => session.signIn({ teammateId }),
  });

  return (
    <div className="signin-form">
      <div className="signin-teammates" role="group" aria-labelledby={labelId}>
        <p className="signin-label" id={labelId}>
          Sign in as
        </p>
        {teammates.map((teammate) => (
          <Button
            key={teammate.id}
            variant="default"
            fullWidth
            justify="flex-start"
            leftSection={
              <span className="signin-initials" aria-hidden>
                {initialsOf(teammate.name)}
              </span>
            }
            disabled={signIn.isPending}
            onClick={() => signIn.mutate(teammate.id)}
          >
            {teammate.name}
          </Button>
        ))}
      </div>
      <Failure error={signIn.error} />
      <p className="signin-note">Local copy with sample data. No password needed.</p>
    </div>
  );
}

/** Shown at every address while signed out, with no sidebar or top bar. */
export function SignInScreen({ started }: { started: StartedSession }) {
  return (
    <main className="signin-page">
      <section className="signin-panel" aria-labelledby="signin-title">
        <div className="signin-brand">
          <Logo size={34} />
          Accountable
        </div>
        <p className="signin-tagline">The team's customers and sales, in one place.</p>
        <h1 className="signin-title" id="signin-title">
          Sign in
        </h1>
        {started.mode === 'local' ? (
          <TeammateSignIn teammates={started.teammates} session={started.session} />
        ) : (
          <PasswordSignIn session={started.session} />
        )}
      </section>
    </main>
  );
}
