import { Clock, Ticket } from 'lucide-react-native';
import { Text, View } from 'react-native';
import { formatXof } from '../../data';
import { DAYLIGHT, togoWeekday, weekSchedule } from '../../data/hours';
import type { OpeningHours } from '../../data/types';
import { useI18n } from '../../i18n/I18nProvider';
import { useSecondPrice } from '../../state/useMoney';
import { palette } from '../../theme/palette';
import { shadows } from '../../theme/shadows';
import { hoursLabel, toneColor } from './hoursLabel';

/** Opening hours (live status + week, in Togo time) and admission in FCFA plus the traveller's second currency. */
export function HoursCard({ hours, feeXof }: { hours: OpeningHours; feeXof: number | null }) {
  const { t } = useI18n();
  const second = useSecondPrice();
  const status = hoursLabel(hours, t);
  const today = togoWeekday();
  const rows = weekSchedule(hours);
  const fee = feeXof && feeXof > 0 ? second(feeXof) : null;

  return (
    <View style={shadows.card} className="rounded-3xl bg-white p-4">
      {/* Hours */}
      <View className="flex-row items-center gap-2.5">
        <View className="h-9 w-9 items-center justify-center rounded-full bg-forest-50">
          <Clock size={17} color={palette.forest.DEFAULT} />
        </View>
        <View className="flex-1">
          <Text className="font-sans-bold text-[15px] text-ink">{t.place.hours}</Text>
          <Text className="font-sans text-[11px] text-ink-500">{t.place.togoTime}</Text>
        </View>
      </View>
      <View
        style={{ backgroundColor: `${toneColor[status.tone]}14` }}
        className="mt-3 flex-row items-center gap-1.5 self-start rounded-full px-3 py-1.5"
      >
        <View style={{ backgroundColor: toneColor[status.tone] }} className="h-2 w-2 rounded-full" />
        <Text style={{ color: toneColor[status.tone] }} className="font-sans-bold text-[13px]">
          {status.text}
        </Text>
      </View>

      {hours.type === 'always' ? (
        <Text className="mt-3 font-sans text-[13px] text-ink-600">{t.place.alwaysNote}</Text>
      ) : hours.type === 'daylight' ? (
        <Text className="mt-3 font-sans text-[13px] leading-5 text-ink-600">
          {t.place.daylightNote.replace('{range}', `${DAYLIGHT.open}–${DAYLIGHT.close}`)}
        </Text>
      ) : (
        <View className="mt-3">
          {rows.map(({ day, closed, range }) => {
            const isToday = day === today;
            return (
              <View
                key={day}
                className={`flex-row items-center justify-between rounded-xl px-2.5 py-[7px] ${isToday ? 'bg-forest-50' : ''}`}
              >
                <Text
                  className={`text-[13px] capitalize ${isToday ? 'font-sans-bold text-forest' : 'font-sans text-ink-600'}`}
                >
                  {t.place.weekdays[day]}
                  {isToday ? ` · ${t.place.today}` : ''}
                </Text>
                <Text
                  className={`text-[13px] ${
                    closed ? 'font-sans-semibold text-scarlet' : isToday ? 'font-sans-bold text-forest' : 'font-sans-semibold text-ink-800'
                  }`}
                >
                  {closed ? t.place.closedDay : range}
                </Text>
              </View>
            );
          })}
        </View>
      )}

      {/* Admission */}
      <View className="mt-4 flex-row items-start gap-2.5 border-t border-sand-100 pt-4">
        <View className="h-9 w-9 items-center justify-center rounded-full bg-gold-50">
          <Ticket size={17} color={palette.gold[700]} />
        </View>
        <View className="flex-1">
          <Text className="font-sans-bold text-[15px] text-ink">{t.place.admission}</Text>
          {feeXof === null ? (
            <Text className="font-sans text-[12px] leading-[18px] text-ink-500">{t.place.variesNote}</Text>
          ) : fee ? (
            <Text className="font-sans text-[12px] leading-[18px] text-ink-500">
              ≈ {fee}
            </Text>
          ) : null}
        </View>
        <Text className="font-display text-[20px] text-ink">
          {feeXof === null ? t.place.varies : feeXof === 0 ? t.place.free : formatXof(feeXof)}
        </Text>
      </View>
      {fee && <Text className="mt-2 font-sans text-[10px] leading-[14px] text-ink-400">{t.place.rateNote}</Text>}
    </View>
  );
}
