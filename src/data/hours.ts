import type { OpeningHours } from './types';

/** Togo runs on GMT all year (Africa/Lome, UTC+0, no daylight saving). */
const togoNow = (now: Date) => ({ day: now.getUTCDay(), minutes: now.getUTCHours() * 60 + now.getUTCMinutes() });

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** Rough daylight window used for sites without fixed hours. */
export const DAYLIGHT: { open: string; close: string; closedDays?: number[] } = { open: '06:00', close: '18:00' };

export type HoursStatus =
  | { state: 'always' }
  | { state: 'open'; closes: string; closingSoon: boolean }
  | { state: 'closed'; opens: string; /** 0 = later today, 1 = tomorrow, … */ inDays: number };

/** Live open/closed status in Togo time. Daylight sites use DAYLIGHT. */
export function hoursStatus(hours: OpeningHours, now = new Date()): HoursStatus {
  if (hours.type === 'always') return { state: 'always' };
  const { open, close, closedDays = [] } = hours.type === 'daylight' ? DAYLIGHT : hours;
  const { day, minutes } = togoNow(now);
  const o = toMinutes(open);
  const c = toMinutes(close);

  if (!closedDays.includes(day) && minutes >= o && minutes < c) {
    return { state: 'open', closes: close, closingSoon: c - minutes <= 60 };
  }
  // Next opening: later today, or the next day that isn't closed.
  for (let i = minutes < o ? 0 : 1; i <= 7; i++) {
    if (!closedDays.includes((day + i) % 7)) return { state: 'closed', opens: open, inDays: i };
  }
  return { state: 'closed', opens: open, inDays: 0 };
}

/** One row per weekday, Monday first, for the hours table. */
export function weekSchedule(hours: OpeningHours) {
  return [1, 2, 3, 4, 5, 6, 0].map((day) => {
    if (hours.type === 'always') return { day, closed: false, range: null };
    const { open, close, closedDays = [] } = hours.type === 'daylight' ? DAYLIGHT : hours;
    return { day, closed: closedDays.includes(day), range: `${open}–${close}` };
  });
}

/** Today's weekday in Togo (0 = Sunday). */
export const togoWeekday = (now = new Date()) => togoNow(now).day;

/** Today's date in Togo, YYYY-MM-DD. */
export const togoToday = (now = new Date()) => now.toISOString().slice(0, 10);
