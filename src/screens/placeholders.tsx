import { useIsFocused, useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import {
  BedDouble,
  Check,
  ChevronLeft,
  Compass,
  Map,
  Sparkles,
  UserRound,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AfroPattern } from '../components/AfroPattern';
import { FlagStripe } from '../components/ui';
import { useI18n } from '../i18n/I18nProvider';
import { TAB_BAR_CLEARANCE } from '../navigation/TabBar';
import type { TabParamList } from '../navigation/types';
import { useFavorites } from '../state/FavoritesProvider';
import { palette } from '../theme/palette';
import { shadows } from '../theme/shadows';

/**
 * Shared shell for screens scheduled in the next build phases. Each one lists
 * the scope it will ship with, so the navigation can be exercised end to end.
 */
function ComingSoon({
  title,
  Icon,
  features,
  isTab,
  children,
}: {
  title: string;
  Icon: LucideIcon;
  features: string[];
  isTab?: boolean;
  children?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const focused = useIsFocused();
  const { t } = useI18n();

  return (
    <View className="flex-1 bg-sand">
      {focused && <StatusBar style="dark" />}
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: (isTab ? TAB_BAR_CLEARANCE : 0) + 32 }}
      >
        <View className="flex-row items-center gap-3 px-5">
          {!isTab && (
            <Pressable
              onPress={() => navigation.goBack()}
              accessibilityLabel="Back"
              className="h-11 w-11 items-center justify-center rounded-full bg-white"
              style={shadows.card}
            >
              <ChevronLeft size={22} color={palette.ink.DEFAULT} />
            </Pressable>
          )}
          <Text className="font-display text-[30px] text-ink">{title}</Text>
        </View>

        <View style={shadows.card} className="mx-5 mt-6 overflow-hidden rounded-[30px] bg-forest-900 p-6">
          <AfroPattern color={palette.gold.DEFAULT} opacity={0.08} size={34} />
          <View className="h-14 w-14 items-center justify-center rounded-2xl bg-gold">
            <Icon size={26} color={palette.forest[900]} />
          </View>
          <Text className="mt-5 font-sans-bold text-[11px] uppercase tracking-[2px] text-gold">{t.soon.title}</Text>
          <Text className="mt-1 font-sans text-[14px] leading-5 text-white/80">{t.soon.body}</Text>
          <View className="mt-5 gap-2.5">
            {features.map((f) => (
              <View key={f} className="flex-row items-start gap-2.5">
                <View className="mt-0.5 h-5 w-5 items-center justify-center rounded-full bg-white/15">
                  <Check size={12} color={palette.gold.DEFAULT} strokeWidth={3} />
                </View>
                <Text className="flex-1 font-sans-medium text-[14px] leading-5 text-white">{f}</Text>
              </View>
            ))}
          </View>
        </View>

        {children}

        <View className="mt-8 items-center gap-3">
          <FlagStripe />
          <Pressable onPress={() => navigation.navigate('Tabs', { screen: 'Home' })}>
            <Text className="font-sans-semibold text-[13px] text-forest">{t.soon.back}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

export function ExploreScreen() {
  const { t } = useI18n();
  const { params } = useRoute<RouteProp<TabParamList, 'Explore'>>();
  return (
    <ComingSoon
      isTab
      title={t.tabs.explore}
      Icon={Compass}
      features={[
        'Grand Marché finder: Beaches, Mountains, Historical sites',
        'Filter drawer: Maritime, Plateaux, Centrale, Kara, Savanes',
        'List / Map toggle with distance badges',
        ...(params?.category ? [`Opened with category filter: ${params.category}`] : []),
      ]}
    />
  );
}

export function GuideScreen() {
  const { params } = useRoute<RouteProp<TabParamList, 'Guide'>>();
  return (
    <ComingSoon
      isTab
      title="Afiwa"
      Icon={Sparkles}
      features={[
        'Vibe Check: describe a mood, get a trip (Kpalimé falls, Aného beaches…)',
        'Conversational guide grounded in Togo tourism facts',
        'Live tools over the places, eats & stays catalogue',
      ]}
    >
      {params?.mood ? (
        <View style={shadows.card} className="mx-5 mt-4 rounded-3xl bg-white p-5">
          <Text className="font-sans-bold text-[11px] uppercase tracking-[2px] text-forest">Mood received</Text>
          <Text className="mt-1 font-display text-[22px] text-ink">“{params.mood}”</Text>
        </View>
      ) : null}
    </ComingSoon>
  );
}

export function ProfileScreen() {
  const { t, lang, setLang } = useI18n();
  const { count } = useFavorites();
  return (
    <ComingSoon
      isTab
      title={t.tabs.profile}
      Icon={UserRound}
      features={['Offline cache manager & regional packs', 'Favourite bookmarks', 'Light / dark mode', 'Pro Pass: offline audio & maps, no ads']}
    >
      <View style={shadows.card} className="mx-5 mt-4 gap-4 rounded-3xl bg-white p-5">
        <View className="flex-row items-center justify-between">
          <Text className="font-sans-semibold text-[15px] text-ink">Language / Langue</Text>
          <View className="flex-row rounded-full bg-sand-100 p-1">
            {(['en', 'fr'] as const).map((code) => (
              <Pressable
                key={code}
                onPress={() => setLang(code)}
                className={`rounded-full px-4 py-1.5 ${lang === code ? 'bg-forest' : ''}`}
              >
                <Text className={`font-sans-bold text-[12px] uppercase ${lang === code ? 'text-white' : 'text-ink-500'}`}>
                  {code}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View className="flex-row items-center justify-between">
          <Text className="font-sans-semibold text-[15px] text-ink">Saved items</Text>
          <Text className="font-sans-bold text-[15px] text-scarlet">{count}</Text>
        </View>
      </View>
    </ComingSoon>
  );
}

export function RestaurantsScreen() {
  return (
    <ComingSoon
      title="Flavors of Togo"
      Icon={UtensilsCrossed}
      features={['Chips: Local fufu, Seafood, International', 'Price tiers $ to $$$$', 'Direct WhatsApp / phone CTA', 'Google Maps directions']}
    />
  );
}

export function HotelsScreen() {
  return (
    <ComingSoon
      title="Rest & Retreat"
      Icon={BedDouble}
      features={['Swipeable galleries', 'Filter by amenities & star rating', 'Booking webview / partner redirect', 'Contact info']}
    />
  );
}

export function SmartMapScreen() {
  return (
    <ComingSoon
      title="Smart Map"
      Icon={Map}
      features={['Native Google Maps / Mapbox', 'Pins: emerald places, amber food, blue hotels', 'Clusters + bottom-sheet previews']}
    />
  );
}
