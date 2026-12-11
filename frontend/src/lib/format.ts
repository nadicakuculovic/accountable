import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';

dayjs.extend(customParseFormat);

const moneyFormat = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});

/** Whole dollars, always with the $: $12,500. */
export function money(value: number): string {
  return moneyFormat.format(Math.round(value));
}

function short(value: number): string {
  return String(Number(value.toFixed(1)));
}

/** For chart axes: $120K, $1.2M. */
export function moneyShort(value: number): string {
  const sign = value < 0 ? '-' : '';
  const size = Math.abs(value);
  if (size >= 1_000_000) return `${sign}$${short(size / 1_000_000)}M`;
  if (size >= 1_000) return `${sign}$${short(size / 1_000)}K`;
  return `${sign}$${Math.round(size)}`;
}

export function percent(value: number): string {
  return `${Math.round(value)}%`;
}

/** A date-only string such as 2026-12-11, read as a local date. Never pass these to new Date(). */
export function parseDate(value: string): Date {
  return dayjs(value, 'YYYY-MM-DD').toDate();
}

/** Dec 11, 2026. Takes a date-only string or a Date. */
export function date(value: string | Date | null | undefined): string {
  if (!value) return '';
  const day = typeof value === 'string' ? dayjs(value.slice(0, 10), 'YYYY-MM-DD') : dayjs(value);
  return day.format('MMM D, YYYY');
}

/** Dec 11, 2026, 2:30 PM, in local time. Takes an ISO time from the server. */
export function dateTime(value: string | Date | null | undefined): string {
  if (!value) return '';
  return dayjs(value).format('MMM D, YYYY, h:mm A');
}

/** Today's date as YYYY-MM-DD, in local time. */
export function todayString(): string {
  return dayjs().format('YYYY-MM-DD');
}

/** Days from today to a date-only string: negative in the past. */
export function daysFrom(today: string, value: string): number {
  return dayjs(value, 'YYYY-MM-DD').diff(dayjs(today, 'YYYY-MM-DD'), 'day');
}

/** "Today", "3 days overdue", "Monday" for the next six days, then "Due Dec 21". */
export function followUpLabel(value: string, today: string): string {
  const days = daysFrom(today, value);
  if (days === 0) return 'Today';
  if (days < 0) return days === -1 ? '1 day overdue' : `${-days} days overdue`;
  if (days <= 6) return dayjs(value, 'YYYY-MM-DD').format('dddd');
  return `Due ${dayjs(value, 'YYYY-MM-DD').format('MMM D')}`;
}

/** A website as a link: adds https:// if there's no scheme. */
export function websiteHref(value: string): string {
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`;
}

export function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}
