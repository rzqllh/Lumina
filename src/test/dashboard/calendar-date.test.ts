import { describe, expect, it } from 'vitest';
import { localCalendarDate } from '@/lib/calendar-date';

describe('local calendar date', () => {
  it('keeps the local day and pads month/day across year boundaries', () => {
    expect(localCalendarDate(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
    expect(localCalendarDate(new Date(2027, 0, 1, 0, 1))).toBe('2027-01-01');
  });
});
