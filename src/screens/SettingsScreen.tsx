import { useNavigation } from '@react-navigation/native';
import { Image } from 'expo-image';
import * as Notifications from 'expo-notifications';
import * as Speech from 'expo-speech';
import {
  Bell,
  BellRing,
  Coins,
  Scale,
  FileText,
  Gauge,
  Gift,
  HardDriveDownload,
  Heart,
  ImageOff,
  Languages,
  LocateFixed,
  MapPinned,
  MessageCircleX,
  MessageSquareX,
  PartyPopper,
  RotateCcw,
  Settings2,
  Trash2,
  Volume2,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Linking, Platform, Text, View } from 'react-native';
import { useAfiwa } from '../afiwa/AfiwaProvider';
import { ChoiceRow, Group, Row, SubPage, ToggleRow, notify, useConfirm } from '../components/profile/SettingsUI';
import { PRIVACY_URL } from '../config/app';
import { data } from '../data';
import { SPOTS } from '../data/spots';
import { useI18n, type LangPref } from '../i18n/I18nProvider';
import { useFavorites } from '../state/FavoritesProvider';
import { useLocation } from '../state/LocationProvider';
import { useReviews } from '../state/ReviewsProvider';
import { SPEECH_RATES, useSettings, type Settings } from '../state/SettingsProvider';
import { eraseAll } from '../state/storage';

type NotifPermission = 'unknown' | 'granted' | 'denied' | 'undetermined';

export function SettingsScreen() {
  const navigation = useNavigation();
  const { t, lang, langPref, setLangPref } = useI18n();
  const s = t.account.settings;
  const { settings, update, resetSettings, resetAll } = useSettings();
  const favorites = useFavorites();
  const reviews = useReviews();
  const afiwa = useAfiwa();
  const location = useLocation();
  const confirm = useConfirm();
  const [perm, setPerm] = useState<NotifPermission>('unknown');

  // Read the notification permission once (no prompt); web has no push here.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    Notifications.getPermissionsAsync()
      .then((p) => setPerm(p.granted ? 'granted' : p.canAskAgain ? 'undetermined' : 'denied'))
      .catch(() => setPerm('unknown'));
  }, []);

  const notif = settings.notifications;
  const setNotif = (patch: Partial<Settings['notifications']>) => update({ notifications: { ...notif, ...patch } });

  const toggleNotifications = async (on: boolean) => {
    if (!on) return setNotif({ enabled: false });
    if (Platform.OS === 'web') return notify(s.notifWeb);
    try {
      const p = await Notifications.requestPermissionsAsync();
      const granted = p.granted;
      setPerm(granted ? 'granted' : p.canAskAgain ? 'undetermined' : 'denied');
      if (granted) setNotif({ enabled: true });
      else notify(s.notifDenied);
    } catch {
      notify(s.notifDenied);
    }
  };

  const testVoice = () => {
    Speech.stop();
    Speech.speak(s.testText, {
      language: lang === 'fr' ? 'fr-FR' : 'en-US',
      rate: SPEECH_RATES[settings.speechRate],
    });
  };

  const clearImages = async () => {
    await Promise.all([Image.clearDiskCache(), Image.clearMemoryCache()]).catch(() => undefined);
    notify(s.clearImagesDone);
  };

  const clearChat = () => {
    afiwa.reset();
    notify(s.clearChatDone);
  };

  const eraseEverything = () =>
    confirm(s.eraseAll, s.eraseAllBody, async () => {
      await eraseAll();
      favorites.clear();
      reviews.clearMine();
      afiwa.reset();
      resetAll();
      setLangPref('device');
      notify(s.erased);
    });

  const openPrivacy = () => (PRIVACY_URL ? Linking.openURL(PRIVACY_URL) : navigation.navigate('Legal', { doc: 'privacy' }));

  const locationSub =
    location.status === 'locating'
      ? s.locating
      : location.status === 'denied'
        ? s.locationDenied
        : location.isUserLocation
          ? s.locationOn
          : s.locationOff;

  const offlineSub = s.offlineSub
    .replace('{places}', String(data.places.length))
    .replace('{restaurants}', String(data.restaurants.length))
    .replace('{hotels}', String(data.hotels.length))
    .replace('{spots}', String(SPOTS.length));

  const langOptions: { value: LangPref; label: string }[] = [
    { value: 'device', label: s.langDevice },
    { value: 'en', label: 'English' },
    { value: 'fr', label: 'Français' },
  ];

  return (
    <SubPage title={s.title}>
      <Group title={s.sections.general} footer={s.currencyNote}>
        <ChoiceRow Icon={Languages} label={s.language} options={langOptions} value={langPref} onChange={setLangPref} />
        <ChoiceRow
          Icon={Coins}
          tone="gold"
          label={s.currency}
          options={(['EUR', 'USD', 'none'] as const).map((c) => ({ value: c, label: s.currencies[c] }))}
          value={settings.currency}
          onChange={(currency) => update({ currency })}
        />
      </Group>

      <Group title={s.sections.afiwa} delay={40}>
        <ChoiceRow
          Icon={Gauge}
          tone="lagoon"
          label={s.speech}
          options={(['slow', 'normal', 'fast'] as const).map((v) => ({ value: v, label: s.speeds[v] }))}
          value={settings.speechRate}
          onChange={(speechRate) => update({ speechRate })}
        />
        <Row Icon={Volume2} tone="lagoon" label={s.test} onPress={testVoice} chevron={false} />
        <ToggleRow Icon={Settings2} tone="lagoon" label={s.autoRead} sub={s.autoReadSub} value={settings.autoRead} onChange={(autoRead) => update({ autoRead })} />
      </Group>

      <Group title={s.sections.notifications} footer={notif.enabled ? s.notifLater : undefined} delay={80}>
        <ToggleRow
          Icon={Bell}
          tone="amber"
          label={s.notif}
          sub={Platform.OS === 'web' ? s.notifWeb : perm === 'denied' ? s.notifDenied : s.notifSub}
          value={notif.enabled && perm !== 'denied'}
          onChange={toggleNotifications}
        />
        {perm === 'denied' && Platform.OS !== 'web' ? <Row Icon={Settings2} tone="ink" label={s.openSettings} onPress={() => Linking.openSettings()} /> : null}
        <ToggleRow
          Icon={PartyPopper}
          tone="amber"
          label={s.topics.events}
          sub={s.topics.eventsSub}
          value={notif.events}
          disabled={!notif.enabled}
          onChange={(events) => setNotif({ events })}
        />
        <ToggleRow
          Icon={BellRing}
          tone="amber"
          label={s.topics.nearby}
          sub={s.topics.nearbySub}
          value={notif.nearby}
          disabled={!notif.enabled}
          onChange={(nearby) => setNotif({ nearby })}
        />
        <ToggleRow
          Icon={Gift}
          tone="amber"
          label={s.topics.offers}
          sub={s.topics.offersSub}
          value={notif.offers}
          disabled={!notif.enabled}
          onChange={(offers) => setNotif({ offers })}
        />
      </Group>

      <Group title={s.sections.location} delay={120}>
        <Row
          Icon={location.isUserLocation ? LocateFixed : MapPinned}
          tone="forest"
          label={s.location}
          sub={locationSub}
          value={!location.isUserLocation && location.status !== 'denied' && location.status !== 'locating' ? s.locationAllow : undefined}
          onPress={location.status === 'denied' ? () => Linking.openSettings() : location.isUserLocation ? undefined : () => location.request()}
          chevron={false}
        />
        {location.status === 'denied' && Platform.OS !== 'web' ? <Row Icon={Settings2} tone="ink" label={s.openSettings} onPress={() => Linking.openSettings()} /> : null}
      </Group>

      <Group title={s.sections.data} delay={160}>
        <Row Icon={HardDriveDownload} tone="forest" label={s.offline} sub={offlineSub} chevron={false} />
        <Row Icon={ImageOff} tone="ink" label={s.clearImages} onPress={clearImages} chevron={false} />
        <Row Icon={MessageCircleX} tone="ink" label={s.clearChat} onPress={clearChat} chevron={false} />
        {favorites.keys.length > 0 ? (
          <Row
            Icon={Heart}
            tone="scarlet"
            label={s.clearSaved}
            value={String(favorites.keys.length)}
            onPress={() => confirm(t.account.saved.clearTitle, t.account.saved.clearBody.replace('{n}', String(favorites.keys.length)), favorites.clear)}
            chevron={false}
          />
        ) : null}
        {reviews.mine.length > 0 ? (
          <Row
            Icon={MessageSquareX}
            tone="scarlet"
            label={s.clearReviews}
            value={String(reviews.mine.length)}
            onPress={() => confirm(s.clearReviews, s.clearReviewsBody.replace('{n}', String(reviews.mine.length)), reviews.clearMine)}
            chevron={false}
          />
        ) : null}
      </Group>

      <Group title={s.sections.privacy} delay={200}>
        <View className="flex-row gap-3 px-4 py-3.5">
          <Text className="flex-1 font-sans text-[13px] leading-5 text-ink-600">{s.privacyNote}</Text>
        </View>
        <Row Icon={FileText} tone="forest" label={s.privacyPolicy} onPress={openPrivacy} role={PRIVACY_URL ? 'link' : 'button'} />
        <Row Icon={Scale} tone="forest" label={t.account.about.terms} onPress={() => navigation.navigate('Legal', { doc: 'terms' })} />
      </Group>

      <Group title={s.sections.reset} delay={240}>
        <Row Icon={RotateCcw} tone="ink" label={s.resetSettings} sub={s.resetSettingsBody} onPress={() => confirm(s.resetSettings, s.resetSettingsBody, resetSettings)} chevron={false} />
        <Row Icon={Trash2} tone="scarlet" label={s.eraseAll} sub={s.eraseAllBody} onPress={eraseEverything} danger chevron={false} />
      </Group>
    </SubPage>
  );
}
