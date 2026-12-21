import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { BedDouble, Compass, Heart, Landmark, MessageSquareText, Star, Trash2, UtensilsCrossed, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { getEntry, typeLabel, type Entry } from '../afiwa/catalog';
import { PressableScale } from '../components/PressableScale';
import { SubPage, useConfirm } from '../components/profile/SettingsUI';
import { subColors, subIcons } from '../components/vibes/icons';
import type { EntityKind } from '../data/types';
import { useI18n } from '../i18n/I18nProvider';
import type { RootStackParamList } from '../navigation/types';
import { useFavorites, type FavoriteKey } from '../state/FavoritesProvider';
import { useReviews } from '../state/ReviewsProvider';
import { palette } from '../theme/palette';
import { shadows } from '../theme/shadows';

const KIND_ICON: Record<Exclude<EntityKind, 'spot'>, LucideIcon> = { place: Landmark, restaurant: UtensilsCrossed, hotel: BedDouble };
const KIND_TINT: Record<Exclude<EntityKind, 'spot'>, { bg: string; fg: string }> = {
  place: { bg: palette.forest[50], fg: palette.forest.DEFAULT },
  restaurant: { bg: palette.amber[50], fg: palette.amber[700] },
  hotel: { bg: palette.lagoon[50], fg: palette.lagoon.DEFAULT },
};
const KINDS: EntityKind[] = ['place', 'restaurant', 'hotel', 'spot'];

function EntryIcon({ e }: { e: Entry }) {
  if (e.kind === 'spot' && e.sub) {
    const Icon = subIcons[e.sub];
    const c = subColors(e.sub);
    return (
      <View className="h-12 w-12 items-center justify-center rounded-2xl" style={{ backgroundColor: c.tint }}>
        <Icon size={22} color={c.solid} />
      </View>
    );
  }
  const k = e.kind === 'spot' ? 'place' : e.kind;
  const Icon = KIND_ICON[k];
  return (
    <View className="h-12 w-12 items-center justify-center rounded-2xl" style={{ backgroundColor: KIND_TINT[k].bg }}>
      <Icon size={22} color={KIND_TINT[k].fg} />
    </View>
  );
}

const splitKey = (key: FavoriteKey) => {
  const i = key.indexOf(':');
  return { kind: key.slice(0, i) as EntityKind, id: key.slice(i + 1) };
};

export function SavedScreen() {
  const navigation = useNavigation();
  const route = useRoute<RouteProp<RootStackParamList, 'Saved'>>();
  const { t, lang } = useI18n();
  const s = t.account.saved;
  const { keys, toggle, clear } = useFavorites();
  const { mine } = useReviews();
  const confirm = useConfirm();
  const [tab, setTab] = useState<'saved' | 'reviews'>(route.params?.tab ?? 'saved');
  const [kind, setKind] = useState<EntityKind | 'all'>('all');

  const counts = Object.fromEntries(KINDS.map((k) => [k, keys.filter((x) => x.startsWith(`${k}:`)).length])) as Record<EntityKind, number>;
  const shown = keys.filter((k) => kind === 'all' || k.startsWith(`${kind}:`));
  const fmtDate = (iso: string) =>
    new Intl.DateTimeFormat(lang === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${iso}T12:00:00Z`));

  const clearAll = () => confirm(s.clearTitle, s.clearBody.replace('{n}', String(keys.length)), clear);

  return (
    <SubPage
      title={tab === 'saved' ? s.title : s.reviewsTitle}
      right={
        tab === 'saved' && keys.length > 0 ? (
          <Pressable onPress={clearAll} accessibilityRole="button" accessibilityLabel={s.clearAll} hitSlop={8} className="flex-row items-center gap-1 px-1">
            <Trash2 size={15} color={palette.scarlet.DEFAULT} />
            <Text className="font-sans-semibold text-[13px] text-scarlet">{s.clearAll}</Text>
          </Pressable>
        ) : undefined
      }
    >
      {/* Saved / My reviews */}
      <View className="mx-5 mt-5 flex-row rounded-2xl bg-sand-100 p-1" accessibilityRole="tablist">
        {(
          [
            ['saved', Heart, `${t.account.profile.stats.saved} · ${keys.length}`],
            ['reviews', MessageSquareText, `${t.account.profile.stats.reviews} · ${mine.length}`],
          ] as const
        ).map(([id, Icon, label]) => {
          const on = tab === id;
          return (
            <Pressable
              key={id}
              onPress={() => setTab(id)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              className={`flex-1 flex-row items-center justify-center gap-1.5 rounded-xl py-2.5 ${on ? 'bg-white' : ''}`}
              style={on ? shadows.card : undefined}
            >
              <Icon size={15} color={on ? palette.forest.DEFAULT : palette.ink[500]} />
              <Text className={`font-sans-bold text-[13px] ${on ? 'text-forest' : 'text-ink-500'}`}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      {tab === 'saved' ? (
        keys.length === 0 ? (
          <Empty Icon={Heart} title={s.empty} body={s.emptyBody} action={s.explore} onAction={() => navigation.navigate('Tabs', { screen: 'Explore' })} />
        ) : (
          <>
            <View className="mx-5 mt-4 flex-row flex-wrap gap-2">
              {(['all', ...KINDS] as const).map((k) => {
                const n = k === 'all' ? keys.length : counts[k];
                if (k !== 'all' && n === 0) return null;
                const on = kind === k;
                return (
                  <Pressable
                    key={k}
                    onPress={() => setKind(k)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: on }}
                    className={`flex-row items-center gap-1.5 rounded-full border px-3.5 py-2 ${on ? 'border-forest-900 bg-forest-900' : 'border-sand-200 bg-white'}`}
                  >
                    <Text className={`font-sans-semibold text-[13px] ${on ? 'text-white' : 'text-ink'}`}>{k === 'all' ? s.all : s.kinds[k]}</Text>
                    <Text className={`font-sans-bold text-[12px] ${on ? 'text-gold' : 'text-ink-400'}`}>{n}</Text>
                  </Pressable>
                );
              })}
            </View>
            <View className="mt-4 gap-3 px-5">
              {shown.map((key, i) => {
                const e = getEntry(key);
                const { kind: k, id } = splitKey(key);
                return (
                  <Animated.View key={key} entering={FadeInDown.delay(Math.min(i, 8) * 40).duration(360)} layout={LinearTransition}>
                    <View style={shadows.card} className="flex-row items-center gap-3 rounded-3xl bg-white p-3">
                      <PressableScale
                        disabled={!e}
                        onPress={() => navigation.navigate('Detail', { kind: k, id })}
                        accessibilityRole="button"
                        accessibilityLabel={e ? `${e.name}, ${typeLabel(e, lang)}, ${e.city}` : s.unavailable}
                        className="flex-1 flex-row items-center gap-3"
                      >
                        {e ? (
                          <EntryIcon e={e} />
                        ) : (
                          <View className="h-12 w-12 items-center justify-center rounded-2xl bg-ink-100">
                            <Compass size={22} color={palette.ink[400]} />
                          </View>
                        )}
                        <View className="flex-1">
                          <Text className="font-sans-bold text-[15px] text-ink" numberOfLines={1}>
                            {e?.name ?? id}
                          </Text>
                          <Text className="mt-0.5 font-sans text-[12px] text-ink-500" numberOfLines={1}>
                            {e ? `${typeLabel(e, lang)} · ${e.city}` : s.unavailable}
                          </Text>
                        </View>
                      </PressableScale>
                      <Pressable
                        onPress={() => toggle(k, id)}
                        accessibilityRole="button"
                        accessibilityLabel={s.remove.replace('{name}', e?.name ?? id)}
                        hitSlop={8}
                        className="h-10 w-10 items-center justify-center rounded-full bg-scarlet-50"
                      >
                        <Heart size={18} color={palette.scarlet.DEFAULT} fill={palette.scarlet.DEFAULT} />
                      </Pressable>
                    </View>
                  </Animated.View>
                );
              })}
            </View>
          </>
        )
      ) : mine.length === 0 ? (
        <Empty Icon={MessageSquareText} title={s.reviewsTitle} body={s.noReviews} action={s.explore} onAction={() => navigation.navigate('Tabs', { screen: 'Explore' })} />
      ) : (
        <View className="mt-4 gap-3 px-5">
          {mine.map((r, i) => {
            const e = getEntry(`${r.targetType}:${r.targetId}`);
            return (
              <Animated.View key={r.id} entering={FadeInDown.delay(Math.min(i, 8) * 40).duration(360)}>
                <PressableScale
                  onPress={() => navigation.navigate('Detail', { kind: r.targetType, id: r.targetId })}
                  accessibilityRole="button"
                  style={shadows.card}
                  className="rounded-3xl bg-white p-4"
                >
                  <View className="flex-row items-center justify-between gap-2">
                    <Text className="flex-1 font-sans-bold text-[15px] text-ink" numberOfLines={1}>
                      {e?.name ?? r.targetId}
                    </Text>
                    <Text className="font-sans text-[12px] text-ink-400">{fmtDate(r.date)}</Text>
                  </View>
                  <View className="mt-1.5 flex-row items-center gap-0.5" accessible accessibilityLabel={`${r.rating}/5`}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star key={n} size={14} color={palette.gold.DEFAULT} fill={n <= r.rating ? palette.gold.DEFAULT : 'transparent'} />
                    ))}
                  </View>
                  {r.comment ? <Text className="mt-2 font-sans text-[14px] leading-5 text-ink-600">{r.comment}</Text> : null}
                  {r.status === 'pending' && (
                    <View className="mt-3 self-start rounded-full bg-amber-50 px-2.5 py-1">
                      <Text className="font-sans-bold text-[11px] text-amber-700">{s.pending}</Text>
                    </View>
                  )}
                </PressableScale>
              </Animated.View>
            );
          })}
        </View>
      )}
    </SubPage>
  );
}

function Empty({ Icon, title, body, action, onAction }: { Icon: LucideIcon; title: string; body: string; action: string; onAction: () => void }) {
  return (
    <Animated.View entering={FadeInDown.duration(420)} style={shadows.card} className="mx-5 mt-6 items-center rounded-3xl bg-white px-6 py-10">
      <View className="h-16 w-16 items-center justify-center rounded-full bg-scarlet-50">
        <Icon size={28} color={palette.scarlet.DEFAULT} />
      </View>
      <Text className="mt-4 font-display text-[20px] text-ink">{title}</Text>
      <Text className="mt-1.5 text-center font-sans text-[14px] leading-5 text-ink-500">{body}</Text>
      <PressableScale onPress={onAction} accessibilityRole="button" className="mt-5 h-11 flex-row items-center gap-2 rounded-full bg-forest px-5">
        <Compass size={16} color={palette.gold.DEFAULT} />
        <Text className="font-sans-bold text-[14px] text-white">{action}</Text>
      </PressableScale>
    </Animated.View>
  );
}
