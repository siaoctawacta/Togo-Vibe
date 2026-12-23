import { useIsFocused, useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import {
  Briefcase,
  Check,
  Crown,
  Heart,
  Info,
  LifeBuoy,
  MapPinned,
  MessageSquareText,
  Pencil,
  Settings as SettingsIcon,
  Share2,
} from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getEntry } from '../afiwa/catalog';
import { useAuth } from '../auth/AuthProvider';
import { AfroPattern } from '../components/AfroPattern';
import { authErrorMessage } from '../components/auth/AuthUI';
import { RateCard } from '../components/profile/RateCard';
import { Group, Row, notify } from '../components/profile/SettingsUI';
import { FlagStripe } from '../components/ui';
import { APP_VERSION, PARTNERS_EMAIL } from '../config/app';
import { useI18n } from '../i18n/I18nProvider';
import { TAB_BAR_CLEARANCE } from '../navigation/TabBar';
import { openMail } from '../state/contact';
import { useFavorites } from '../state/FavoritesProvider';
import { storeUrl } from '../state/rating';
import { useReviews } from '../state/ReviewsProvider';
import { useSettings } from '../state/SettingsProvider';
import { useSync } from '../sync/SyncProvider';
import { palette } from '../theme/palette';
import { readable } from '../theme/layout';
import { shadows } from '../theme/shadows';

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View className="flex-1 items-center rounded-2xl bg-white/10 py-3" accessible accessibilityLabel={`${value} ${label}`}>
      <Text className="font-display text-[24px] text-white">{value}</Text>
      <Text className="font-sans-semibold text-[11px] uppercase tracking-wider text-white/70">{label}</Text>
    </View>
  );
}

export function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const focused = useIsFocused();
  const { t, lang } = useI18n();
  const p = t.account.profile;
  const { pending } = useSync();
  const { profile } = useSettings();
  const { setName } = useAuth();
  const { keys } = useFavorites();
  const { mine } = useReviews();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(profile.name);
  const saving = useRef(false);

  const regions = new Set(keys.map((k) => getEntry(k)?.region).filter(Boolean)).size;
  const since = new Intl.DateTimeFormat(lang === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(
    new Date(`${profile.since}T12:00:00Z`),
  );
  const name = profile.name || p.guest;

  // The account owns the name; the sync layer copies it to the profile on this phone.
  const saveName = async () => {
    if (saving.current) return;
    const next = draft.trim().slice(0, 40);
    // An account always has a name: an emptied field keeps the current one.
    if (next && next !== profile.name) {
      saving.current = true;
      try {
        await setName(next);
      } catch (error) {
        notify(authErrorMessage(t, error));
      } finally {
        saving.current = false;
      }
    }
    setEditing(false);
  };
  const share = () => {
    const url = storeUrl();
    Share.share({ message: url ? `${p.shareText} ${url}` : p.shareText }).catch(() => {});
  };
  const partner = () => {
    if (PARTNERS_EMAIL) openMail(PARTNERS_EMAIL, t.account.help.partnerSubject, t.account.help.partnerBody);
    else navigation.navigate('Help');
  };

  return (
    <View className="flex-1 bg-sand">
      {focused && <StatusBar style="light" />}
      <ScrollView contentContainerStyle={{ paddingBottom: TAB_BAR_CLEARANCE + 32 }} keyboardShouldPersistTaps="handled">
        {/* Header */}
        <View style={{ paddingTop: insets.top + 18 }} className="overflow-hidden rounded-b-4xl px-5 pb-6">
          <LinearGradient colors={[palette.forest[800], palette.forest[900]]} style={StyleSheet.absoluteFill} />
          <AfroPattern color={palette.gold.DEFAULT} opacity={0.08} size={32} />
          <View style={readable}>
          <View className="flex-row items-center justify-between">
            <Text className="font-sans-bold text-[11px] uppercase tracking-[2px] text-gold">{t.tabs.profile}</Text>
            <Pressable
              onPress={() => navigation.navigate('Settings')}
              accessibilityRole="button"
              accessibilityLabel={t.account.settings.title}
              className="h-10 w-10 items-center justify-center rounded-full bg-white/10"
            >
              <SettingsIcon size={19} color="white" />
            </Pressable>
          </View>

          <Animated.View entering={FadeInUp.duration(420)} className="mt-3 flex-row items-center gap-4">
            <View className="h-[72px] w-[72px] items-center justify-center rounded-full border-2 border-gold bg-gold">
              <Text className="font-display text-[28px] text-forest-900">{profile.name ? initials(profile.name) : '🇹🇬'}</Text>
            </View>
            <View className="flex-1">
              {editing ? (
                <View className="flex-row items-center gap-2">
                  <TextInput
                    value={draft}
                    onChangeText={setDraft}
                    onSubmitEditing={saveName}
                    placeholder={p.namePlaceholder}
                    placeholderTextColor={palette.ink[400]}
                    autoFocus
                    maxLength={40}
                    returnKeyType="done"
                    accessibilityLabel={p.namePlaceholder}
                    className="h-11 flex-1 rounded-xl bg-white px-3 font-sans-semibold text-[16px] text-ink"
                  />
                  <Pressable onPress={saveName} accessibilityRole="button" accessibilityLabel={p.save} className="h-11 w-11 items-center justify-center rounded-xl bg-gold">
                    <Check size={20} color={palette.forest[900]} />
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  onPress={() => {
                    setDraft(profile.name);
                    setEditing(true);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`${name}. ${p.editName}`}
                  className="flex-row items-center gap-2"
                >
                  <Text className="font-display text-[26px] text-white" numberOfLines={1}>
                    {name}
                  </Text>
                  <Pencil size={15} color={palette.gold.DEFAULT} />
                </Pressable>
              )}
              <Text className="mt-0.5 font-sans text-[13px] text-white/75">{p.since.replace('{date}', since)}</Text>
            </View>
          </Animated.View>

          <Animated.View entering={FadeInUp.delay(80).duration(420)} className="mt-5 flex-row gap-2.5">
            <Stat value={keys.length} label={p.stats.saved} />
            <Stat value={mine.length} label={p.stats.reviews} />
            <Stat value={regions} label={p.stats.regions} />
          </Animated.View>
          <Text className="mt-3 text-center font-sans text-[11px] text-white/60">
            {pending === 0 ? p.synced : pending === 1 ? p.pendingOne : p.pendingMany.replace('{n}', String(pending))}
          </Text>
          </View>
        </View>

        <View style={readable}>
        <RateCard />

        <Group delay={60}>
          <Row Icon={Heart} tone="scarlet" label={p.menu.saved} sub={p.menu.savedSub.replace('{n}', String(keys.length))} onPress={() => navigation.navigate('Saved')} />
          <Row
            Icon={MessageSquareText}
            tone="gold"
            label={p.menu.reviews}
            sub={p.menu.reviewsSub.replace('{n}', String(mine.length))}
            onPress={() => navigation.navigate('Saved', { tab: 'reviews' })}
          />
          <Row Icon={MapPinned} tone="lagoon" label={t.smartMap.title} onPress={() => navigation.navigate('SmartMap')} />
        </Group>

        <Group delay={120}>
          <Row Icon={SettingsIcon} label={p.menu.settings} sub={p.menu.settingsSub} onPress={() => navigation.navigate('Settings')} />
          <Row Icon={LifeBuoy} tone="lagoon" label={p.menu.help} sub={p.menu.helpSub} onPress={() => navigation.navigate('Help')} />
          <Row Icon={Info} tone="ink" label={p.menu.about} sub={p.menu.aboutSub} onPress={() => navigation.navigate('About')} />
        </Group>

        <Group delay={180}>
          <Row Icon={Share2} tone="forest" label={p.menu.share} sub={p.menu.shareSub} onPress={share} chevron={false} />
          <Row Icon={Briefcase} tone="amber" label={p.menu.partner} sub={p.menu.partnerSub} onPress={partner} />
        </Group>

        {/* Pro Pass: announced, not sold yet. */}
        <Animated.View entering={FadeInDown.delay(240).duration(420)} style={shadows.card} className="mx-5 mt-6 flex-row items-center gap-4 rounded-3xl bg-white p-5">
          <View className="h-12 w-12 items-center justify-center rounded-2xl bg-gold">
            <Crown size={22} color={palette.forest[900]} />
          </View>
          <View className="flex-1">
            <View className="flex-row items-center gap-2">
              <Text className="font-display text-[18px] text-ink">{p.pro.title}</Text>
              <View className="rounded-full bg-gold-50 px-2 py-0.5">
                <Text className="font-sans-bold text-[10px] uppercase text-gold-700">{p.pro.badge}</Text>
              </View>
            </View>
            <Text className="mt-0.5 font-sans text-[13px] leading-[18px] text-ink-500">{p.pro.body}</Text>
          </View>
        </Animated.View>

        <View className="mt-8 items-center gap-2">
          <FlagStripe />
          <Text className="font-sans text-[12px] text-ink-400">TogoPulse · {t.account.about.version.replace('{v}', APP_VERSION)}</Text>
        </View>
        </View>
      </ScrollView>
    </View>
  );
}
