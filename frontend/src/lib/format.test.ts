import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  date,
  dateTime,
  followUpLabel,
  money,
  moneyShort,
  parseDate,
  percent,
  todayString,
  websiteHref,
} from './format';

afterEach(() => {
  vi.useRealTimers();
});

describe('money', () => {
  it('shows whole dollars with the $', () => {
    expect(money(12500)).toBe('$12,500');
    expect(money(0)).toBe('$0');
    expect(money(1_018_800)).toBe('$1,018,800');
    expect(money(1012.5)).toBe('$1,013');
  });

  it('shortens for chart axes', () => {
    expect(moneyShort(120_000)).toBe('$120K');
    expect(moneyShort(1_200_000)).toBe('$1.2M');
    expect(moneyShort(1_000_000)).toBe('$1M');
    expect(moneyShort(50_000)).toBe('$50K');
    expect(moneyShort(2_500)).toBe('$2.5K');
    expect(moneyShort(0)).toBe('$0');
  });

  it('keeps the minus sign in front of the $ on chart axes', () => {
    expect(moneyShort(-120_000)).toBe('-$120K');
    expect(moneyShort(-1_500_000)).toBe('-$1.5M');
    expect(moneyShort(-40)).toBe('-$40');
  });
});

describe('percent', () => {
  it('shows whole percents', () => {
    expect(percent(40)).toBe('40%');
    expect(percent(0)).toBe('0%');
  });
});

describe('dates', () => {
  it('shows a date', () => {
    expect(date('2026-12-11')).toBe('Dec 11, 2026');
    expect(date('')).toBe('');
    expect(date(null)).toBe('');
    expect(date(new Date(2026, 11, 11, 23, 30))).toBe('Dec 11, 2026');
  });

  it('shows a date and time in local time', () => {
    expect(dateTime(new Date(2026, 11, 11, 14, 30))).toBe('Dec 11, 2026, 2:30 PM');
    const utc = new Date(Date.UTC(2026, 11, 11, 14, 30));
    expect(dateTime(utc.toISOString())).toBe(dateTime(utc));
    expect(dateTime(null)).toBe('');
  });

  it("gives today as the computer's local date", () => {
    // Late in the evening, local time: the UTC date may already be tomorrow.
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 11, 23, 30) });
    expect(todayString()).toBe('2026-12-11');
  });

  it('reads date-only strings as local dates', () => {
    const parsed = parseDate('2026-12-11');
    expect(parsed.getFullYear()).toBe(2026);
    expect(parsed.getMonth()).toBe(11);
    expect(parsed.getDate()).toBe(11);
    expect(parsed.getHours()).toBe(0);
    // The first of a month stays the first, whatever the time zone.
    expect(date('2026-12-01')).toBe('Dec 1, 2026');
  });
});

describe('followUpLabel', () => {
  const today = '2026-12-11'; // a Friday
  it('says today, overdue, and weekday names', () => {
    expect(followUpLabel('2026-12-11', today)).toBe('Today');
    expect(followUpLabel('2026-12-10', today)).toBe('1 day overdue');
    expect(followUpLabel('2026-12-08', today)).toBe('3 days overdue');
    expect(followUpLabel('2026-12-12', today)).toBe('Saturday');
    expect(followUpLabel('2026-12-14', today)).toBe('Monday');
    expect(followUpLabel('2026-12-17', today)).toBe('Thursday');
    expect(followUpLabel('2026-12-21', today)).toBe('Due Dec 21');
  });

  it('counts across a month and a year', () => {
    expect(followUpLabel('2026-11-30', today)).toBe('11 days overdue');
    expect(followUpLabel('2027-01-01', '2026-12-31')).toBe('Friday');
  });
});

describe('websiteHref', () => {
  it('adds https:// when there is no scheme', () => {
    expect(websiteHref('brightfold.test')).toBe('https://brightfold.test');
    expect(websiteHref('http://brightfold.test')).toBe('http://brightfold.test');
  });
});
