import { useNavigation } from '@react-navigation/native';
import { BookOpen, Compass, Scale, ShieldCheck } from 'lucide-react-native';
import { Linking, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Group, Row, SubPage } from '../components/profile/SettingsUI';
import { AfroPattern } from '../components/AfroPattern';
import { FlagStripe } from '../components/ui';
import { APP_NAME, APP_VERSION, PRIVACY_URL } from '../config/app';
import { data } from '../data';
import { SPOTS } from '../data/spots';
import { useI18n } from '../i18n/I18nProvider';
import { palette } from '../theme/palette';
import { shadows } from '../theme/shadows';

export function AboutScreen() {
  const navigation = useNavigation();
  const { t } = useI18n();
  const a = t.account.about;
  const counts = [
    [data.places.length, a.counts.places],
    [data.restaurants.length, a.counts.restaurants],
    [data.hotels.length, a.counts.hotels],
    [SPOTS.length, a.counts.spots],
  ] as const;

  return (
    <SubPage title={a.title}>
      <Animated.View entering={FadeInDown.duration(420)} style={shadows.card} className="mx-5 mt-5 items-center rounded-3xl bg-white px-6 py-7">
        <View className="h-[76px] w-[76px] items-center justify-center overflow-hidden rounded-[22px] bg-forest-900" accessible={false}>
          <View className="absolute inset-0">
            <AfroPattern color={palette.gold.DEFAULT} opacity={0.18} size={22} />
          </View>
          <Compass size={38} color={palette.gold.DEFAULT} strokeWidth={2.2} />
        </View>
        <Text className="mt-3 font-display text-[26px] text-ink">{APP_NAME}</Text>
        <Text className="mt-0.5 font-sans text-[14px] text-ink-500">{a.tagline}</Text>
        <FlagStripe className="mt-3" />
        <Text className="mt-3 font-sans-semibold text-[12px] text-ink-400">{a.version.replace('{v}', APP_VERSION)}</Text>
        <Text className="mt-4 text-center font-sans text-[14px] leading-[21px] text-ink-600">{a.mission}</Text>
      </Animated.View>

      <Group title={a.inApp} delay={60}>
        <View className="flex-row flex-wrap px-2 py-3">
          {counts.map(([n, label]) => (
            <View key={label} className="w-1/2 items-center py-2">
              <Text className="font-display text-[24px] text-forest">{n}</Text>
              <Text className="font-sans text-[12px] text-ink-500">{label}</Text>
            </View>
          ))}
        </View>
      </Group>

      <Group title={a.sourcesTitle} delay={120}>
        {a.sources.map((src) => (
          <View key={src.title} className="px-4 py-3">
            <Text className="font-sans-semibold text-[15px] text-ink">{src.title}</Text>
            <Text className="mt-0.5 font-sans text-[13px] leading-5 text-ink-500">{src.body}</Text>
          </View>
        ))}
      </Group>

      <Group title={a.legalTitle} delay={180}>
        <Row
          Icon={ShieldCheck}
          label={a.privacy}
          role={PRIVACY_URL ? 'link' : 'button'}
          onPress={() => (PRIVACY_URL ? Linking.openURL(PRIVACY_URL) : navigation.navigate('Legal', { doc: 'privacy' }))}
        />
        <Row Icon={Scale} label={a.terms} onPress={() => navigation.navigate('Legal', { doc: 'terms' })} />
        <Row Icon={BookOpen} label={a.licenses} onPress={() => navigation.navigate('Legal', { doc: 'licenses' })} />
      </Group>

      <View className="mt-6 flex-row items-center justify-center gap-2">
        <Text className="font-sans-semibold text-[12px] text-ink-400">{a.madeFor}</Text>
      </View>
    </SubPage>
  );
}
