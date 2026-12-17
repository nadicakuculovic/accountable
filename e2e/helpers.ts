import type { APIRequestContext, Locator, Page } from '@playwright/test';
import { expect } from './fixtures';

let counter = 0;

/** A name no other test uses, so specs can share one database. */
export function unique(label: string): string {
  counter += 1;
  return `${label} ${Date.now().toString(36)}${counter}`;
}

/** A local date as YYYY-MM-DD, `offset` days from today. */
export function isoDay(offset = 0): string {
  const day = new Date();
  day.setDate(day.getDate() + offset);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
}

/** Today as the app shows it, such as "Dec 11, 2026". */
export function todayText(): string {
  return new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

type Ref = { id: number; name: string };

/** The stand-in's made-up teammates, as in backend/accountable/auth/stand_in.py. */
export const TEAMMATES = [
  {
    id: '00000000-0000-4000-8000-0000000000a1',
    name: 'Alex Rivera',
    email: 'alex.rivera@accountable.test',
  },
  {
    id: '00000000-0000-4000-8000-0000000000a2',
    name: 'Jordan Lee',
    email: 'jordan.lee@accountable.test',
  },
  {
    id: '00000000-0000-4000-8000-0000000000a3',
    name: 'Priya Natarajan',
    email: 'priya.natarajan@accountable.test',
  },
] as const;

export type TeammateName = (typeof TEAMMATES)[number]['name'];

/**
 * Sets up records through the API, so a test only drives the screens it is about. Built from
 * the `request` fixture, it acts as the browser's teammate; `as` gives one that acts as another.
 */
export class Api {
  constructor(
    private readonly request: APIRequestContext,
    private readonly token?: string,
  ) {}

  /** The same API, signed in through the stand-in as another teammate. */
  async as(name: TeammateName): Promise<Api> {
    const teammate = TEAMMATES.find((candidate) => candidate.name === name)!;
    const { access_token } = await this.post<{ access_token: string }>('/api/auth/stand-in', {
      user_id: teammate.id,
    });
    return new Api(this.request, access_token);
  }

  /** This teammate's token, in place of the one the `request` fixture sends. */
  private headers(): Record<string, string> | undefined {
    return this.token ? { Authorization: `Bearer ${this.token}` } : undefined;
  }

  async post<T>(path: string, data: object): Promise<T> {
    const response = await this.request.post(path, { data, headers: this.headers() });
    expect(response.ok(), `${path}: ${await response.text()}`).toBeTruthy();
    return (await response.json()) as T;
  }

  async patch<T>(path: string, data: object): Promise<T> {
    const response = await this.request.patch(path, { data, headers: this.headers() });
    expect(response.ok(), `${path}: ${await response.text()}`).toBeTruthy();
    return (await response.json()) as T;
  }

  async get<T>(path: string): Promise<T> {
    const response = await this.request.get(path, { headers: this.headers() });
    expect(response.ok(), `${path}: ${await response.text()}`).toBeTruthy();
    return (await response.json()) as T;
  }

  organization(name = unique('Org'), extra: object = {}) {
    return this.post<Ref>('/api/organizations', { name, ...extra });
  }

  contact(name = unique('Contact'), extra: object = {}) {
    return this.post<Ref & { status: string }>('/api/contacts', { name, ...extra });
  }

  deal(organizationId: number, name = unique('Deal'), extra: object = {}) {
    return this.post<Ref>('/api/deals', {
      name,
      organization_id: organizationId,
      stage: 'new',
      value: 10000,
      ...extra,
    });
  }

  activity(body: object) {
    return this.post<{ id: number }>('/api/activities', {
      type: 'note',
      description: 'Checked in about the order',
      ...body,
    });
  }

  timeline(scope: { deal_id: number } | { contact_id: number }) {
    const [key, id] = Object.entries(scope)[0];
    return this.get<{
      items: { id: number; type: string; from_stage: string | null; to_stage: string | null }[];
      total: number;
    }>(`/api/activities?${key}=${id}`);
  }
}

export function dialog(page: Page): Locator {
  return page.getByRole('dialog');
}

/** Picks an option in a searchable select by typing its name. */
export async function choose(page: Page, field: string, option: string) {
  const input = dialog(page).getByRole('combobox', { name: field });
  await input.click();
  await input.fill(option);
  await page.getByRole('option', { name: option, exact: true }).click();
  await expect(input).toHaveValue(option);
}

/** Picks one option of a fixed select, such as Stage. */
export async function pick(page: Page, field: string, option: string) {
  await dialog(page).getByRole('combobox', { name: field }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
}

export async function search(page: Page, plural: string, text: string) {
  await page.getByRole('textbox', { name: `Search ${plural}` }).fill(text);
  await expect(page).toHaveURL(
    new RegExp(`[?&]q=${encodeURIComponent(text).replace(/%20/g, '(\\+|%20)')}`),
  );
}

export function rows(page: Page): Locator {
  return page.locator('table tbody tr');
}

export function row(page: Page, name: string): Locator {
  return rows(page).filter({ has: page.getByRole('link', { name, exact: true }) });
}

/** The text in one column of every row on the page, counted from 1, once the table has loaded. */
export async function column(page: Page, n: number): Promise<string[]> {
  // While new rows load, the table still shows the old ones and is marked busy.
  await expect(page.locator('table[aria-busy="true"]')).toHaveCount(0);
  return page.locator(`table tbody tr td:nth-child(${n})`).allInnerTexts();
}

export async function sortBy(page: Page, header: string, direction: 'ascending' | 'descending') {
  // A sorted column's button also carries its arrow's label, such as "Name A to Z".
  const name = new RegExp(`^${header}( A to Z| Z to A)?$`);
  const th = page.locator('thead th').filter({ has: page.getByRole('button', { name }) });
  for (let i = 0; i < 2; i += 1) {
    const current = (await th.getAttribute('aria-sort')) ?? 'none';
    if (current === direction) break;
    await th.getByRole('button').click();
    // Wait for the table to take the click before deciding whether to click again.
    await expect(th).not.toHaveAttribute('aria-sort', current);
  }
  await expect(th).toHaveAttribute('aria-sort', direction);
}

export function notification(page: Page, text: string): Locator {
  return page.locator('.mantine-Notification-root').filter({ hasText: text });
}

/** A date as the app shows it, `offset` days from today, such as "Dec 14, 2026". */
export function dayText(offset = 0): string {
  const day = new Date();
  day.setDate(day.getDate() + offset);
  return day.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function timeline(page: Page): Locator {
  return page.getByRole('list', { name: 'Timeline' });
}

export function entry(page: Page, text: string): Locator {
  return timeline(page).getByRole('listitem').filter({ hasText: text });
}
