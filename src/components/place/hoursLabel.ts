import { hoursStatus, type HoursStatus } from '../../data/hours';
import type { OpeningHours } from '../../data/types';
import type { Strings } from '../../i18n/strings';
import { palette } from '../../theme/palette';

export type HoursTone = 'open' | 'soon' | 'closed';

/** One or two words for tight spaces: "Open now", "Closed", "Open 24 hours". */
export function hoursShortLabel(hours: OpeningHours, t: Strings): { text: string; tone: HoursTone } {
  const { tone } = hoursLabel(hours, t);
  const s = t.place.status;
  if (hours.type === 'always') return { text: s.always, tone };
  return { text: tone === 'closed' ? s.closed : s.open, tone };
}

/** Localized open/closed label, e.g. "Open now · Closes 17:30". */
export function hoursLabel(
  hours: OpeningHours,
  t: Strings,
  status: HoursStatus = hoursStatus(hours),
): { text: string; tone: HoursTone } {
  const s = t.place.status;
  if (status.state === 'always') return { text: s.always, tone: 'open' };
  if (hours.type === 'daylight' && status.state === 'open') return { text: s.daylight, tone: 'open' };
  if (status.state === 'open') {
    return status.closingSoon
      ? { text: s.closingSoon.replace('{t}', status.closes), tone: 'soon' }
      : { text: `${s.open} · ${s.closesAt.replace('{t}', status.closes)}`, tone: 'open' };
  }
  const when =
    status.inDays === 0
      ? s.opensToday.replace('{t}', status.opens)
      : status.inDays === 1
        ? s.opensTomorrow.replace('{t}', status.opens)
        : s.opensOn
            .replace('{day}', t.place.weekdays[(new Date().getUTCDay() + status.inDays) % 7])
            .replace('{t}', status.opens);
  return { text: `${s.closed} · ${when}`, tone: 'closed' };
}

export const toneColor: Record<HoursTone, string> = {
  open: palette.forest[500],
  soon: palette.amber[700],
  closed: palette.scarlet.DEFAULT,
};
