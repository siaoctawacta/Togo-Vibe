import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronLeft, Clock, MapPin, Phone, Ticket } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ContactActions } from '../components/restaurants/ContactActions';
import { cuisineTone, SmartImage, type ImageTone } from '../components/SmartImage';
import { PriceTier, Rating, SaveButton } from '../components/ui';
import { formatXof, getHotel, getRestaurant } from '../data';
import { useI18n } from '../i18n/I18nProvider';
import type { RootStackParamList } from '../navigation/types';
import { PlaceDetailScreen } from './PlaceDetailScreen';
import { palette } from '../theme/palette';
import { shadows } from '../theme/shadows';

interface ViewModel {
  title: string;
  image?: string;
  tone: ImageTone;
  location: string;
  rating: number;
  reviews: number;
  body?: string;
  facts: { Icon: typeof Clock; label: string; value: ReactNode }[];
}

/** Places get the full Place Details screen; restaurants and hotels keep this page until their own screens. */
export function DetailScreen() {
  const { params } = useRoute<RouteProp<RootStackParamList, 'Detail'>>();
  return params.kind === 'place' ? <PlaceDetailScreen id={params.id} /> : <BasicDetail kind={params.kind} id={params.id} />;
}

/** Lightweight detail page for restaurants and hotels. */
function BasicDetail({ kind, id }: { kind: 'restaurant' | 'hotel'; id: string }) {
  const params = { kind, id };
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { l, t } = useI18n();
  const vm = toViewModel(params.kind, params.id, l, t.home.perNight);
  const restaurant = kind === 'restaurant' ? getRestaurant(id) : undefined;

  if (!vm) {
    return (
      <View className="flex-1 items-center justify-center bg-sand">
        <Text className="font-sans text-ink-500">Not found</Text>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-sand">
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}>
        <View className="h-[380px] overflow-hidden rounded-b-4xl">
          <SmartImage src={vm.image} tone={vm.tone} style={StyleSheet.absoluteFill} iconSize={80} priority="high" />
          <LinearGradient
            colors={['rgba(8,43,34,0.55)', 'rgba(8,43,34,0)', 'rgba(8,43,34,0.85)']}
            locations={[0, 0.35, 1]}
            style={StyleSheet.absoluteFill}
          />
          <View style={{ top: insets.top + 8 }} className="absolute left-5 right-5 flex-row justify-between">
            <Pressable
              onPress={() => navigation.goBack()}
              accessibilityLabel="Back"
              className="h-10 w-10 items-center justify-center rounded-full bg-white/90"
            >
              <ChevronLeft size={22} color={palette.ink.DEFAULT} />
            </Pressable>
            <SaveButton kind={params.kind} id={params.id} size={40} />
          </View>
          <View className="absolute bottom-6 left-5 right-5">
            <Text className="font-display text-[32px] leading-[38px] text-white">{vm.title}</Text>
            <View className="mt-2 flex-row items-center gap-4">
              <View className="flex-row items-center gap-1">
                <MapPin size={14} color={palette.gold.DEFAULT} />
                <Text className="font-sans-medium text-[13px] text-white/90">{vm.location}</Text>
              </View>
              <Rating value={vm.rating} count={vm.reviews} dark />
            </View>
          </View>
        </View>

        <Animated.View entering={FadeInDown.duration(450)} className="px-5 pt-6">
          <View style={shadows.card} className="flex-row rounded-3xl bg-white p-4">
            {vm.facts.map(({ Icon, label, value }, i) => (
              <View key={label} className={`flex-1 items-center gap-1.5 ${i > 0 ? 'border-l border-sand-200' : ''}`}>
                <Icon size={18} color={palette.forest.DEFAULT} />
                <Text className="font-sans text-[11px] text-ink-500">{label}</Text>
                {typeof value === 'string' ? (
                  <Text className="text-center font-sans-bold text-[13px] text-ink">{value}</Text>
                ) : (
                  value
                )}
              </View>
            ))}
          </View>
          {vm.body ? <Text className="mt-6 font-sans text-[15px] leading-6 text-ink-800">{vm.body}</Text> : null}
          {restaurant && (
            <View className="mt-6">
              <ContactActions restaurant={restaurant} />
            </View>
          )}
          <Text className="mt-6 font-sans text-[12px] text-ink-400">
            {kind === 'restaurant'
              ? 'Photos of dishes, the menu and reviews arrive with the restaurant details page.'
              : 'Gallery, booking and reviews arrive with the Hotels screen.'}
          </Text>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

function toViewModel(
  kind: 'restaurant' | 'hotel',
  id: string,
  l: ReturnType<typeof useI18n>['l'],
  perNight: string,
): ViewModel | null {
  if (kind === 'restaurant') {
    const r = getRestaurant(id);
    if (!r) return null;
    return {
      title: r.name,
      image: r.images[0],
      tone: cuisineTone(r.cuisine),
      location: r.city,
      rating: r.ratingAvg,
      reviews: r.reviewCount,
      body: r.specialties.map(l).join(' · '),
      facts: [
        { Icon: Ticket, label: 'Price', value: <PriceTier tier={r.priceTier} /> },
        { Icon: Phone, label: 'Phone', value: r.contact.phone },
      ],
    };
  }
  const h = getHotel(id);
  if (!h) return null;
  return {
    title: h.name,
    image: h.images[0],
    tone: 'hotel',
    location: h.city,
    rating: h.ratingAvg,
    reviews: h.reviewCount,
    facts: [
      { Icon: Ticket, label: 'From', value: `${formatXof(h.pricePerNightXof)} ${perNight}` },
      { Icon: Phone, label: 'Phone', value: h.contactPhone },
    ],
  };
}
