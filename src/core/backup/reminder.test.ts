import { describe, expect, it } from 'vitest';
import { markExported, parseBackupState, REMINDER_MS, shouldRemind, snooze, withFirstLaunch } from './reminder';

const day = 24 * 60 * 60 * 1000;
const t0 = 1_000_000_000_000;

describe('export reminder', () => {
  it('counts from the first launch until the first export', () => {
    const state = withFirstLaunch({}, t0);
    expect(shouldRemind(state, t0 + 7 * day, true)).toBe(false);
    expect(shouldRemind(state, t0 + 7 * day + 1, true)).toBe(true);
    expect(withFirstLaunch(state, t0 + day)).toBe(state);
  });

  it('restarts the count on export', () => {
    const exported = markExported(withFirstLaunch({}, t0), t0 + 10 * day);
    expect(shouldRemind(exported, t0 + 16 * day, true)).toBe(false);
    expect(shouldRemind(exported, t0 + 18 * day, true)).toBe(true);
  });

  it('is hidden for 7 more days after dismissal and when there are no projects', () => {
    const due = withFirstLaunch({}, t0);
    const later = t0 + 8 * day;
    const snoozed = snooze(due, later);
    expect(shouldRemind(snoozed, later + REMINDER_MS - 1, true)).toBe(false);
    expect(shouldRemind(snoozed, later + REMINDER_MS, true)).toBe(true);
    expect(shouldRemind(due, later, false)).toBe(false);
    expect(shouldRemind({}, later, true)).toBe(false);
  });

  it('keeps only valid stored values', () => {
    expect(parseBackupState({ lastExportAt: 5, firstLaunchAt: 'x', snoozedUntil: NaN, persistRequested: true })).toEqual({
      lastExportAt: 5,
      persistRequested: true,
    });
    expect(parseBackupState(null)).toEqual({});
  });
});
