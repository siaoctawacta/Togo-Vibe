import { StackActions, useNavigation } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Database,
  Globe,
  Info,
  Link2,
  MapPinned,
  Navigation,
  Phone,
  Sparkles,
  type LucideIcon,
} from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AfroPattern } from '../components/AfroPattern';
import { LocationCard } from '../components/place/LocationCard';
import { PressableScale } from '../components/PressableScale';
import { useOpenContact } from '../components/restaurants/ContactActions';
import { SaveButton } from '../components/ui';
import { categoryIcons, subIcons, vibeColors } from '../components/vibes/icons';
import { VibeBadge } from '../components/vibes/VibeBadge';
import { VibeRow } from '../components/vibes/VibeRow';
import { getCategory, getSubcategory, type SubcategoryId } from '../data/categories';
import { telUrl } from '../data/contact';
import { regionName } from '../data/explore';
import { directionsUrl, haversineKm } from '../data/geo';
import { getSpot, nearbyInSub } from '../data/spots';
import type { Spot } from '../data/types';
import { useI18n } from '../i18n/I18nProvider';
import { useLocation } from '../state/LocationProvider';
import { gutterFor } from '../theme/layout';
import { palette } from '../theme/palette';
import { shadows } from '../theme/shadows';

/** Show a link without its scheme and trailing slash: "facebook.com/…". */
const prettyUrl = (u: string) => u.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');

/**
 * Detail page for a local spot. Spots have no photos, so the header is the
 * category colour with the subcategory's animated icon. Below: the season for
 * events, what the entry is and where it comes from, contact links, the mini
 * map and more of the same kind nearby.
 */
export function SpotDetailScreen({ id }: { id: string }) {
  const spot = getSpot(id);
  if (!spot) {
    return (
      <View className="flex-1 items-center justify-center bg-sand">
        <Text className="font-sans text-ink-500">Not found</Text>
      </View>
    );
  }
  return <SpotDetail spot={spot} />;
}

function SpotDetail({ spot: s }: { spot: Spot }) {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { t, lang, l } = useI18n();
  const v = t.vibes;
  const { origin, isUserLocation } = useLocation();
  const openContact = useOpenContact();

  const subId = s.sub as SubcategoryId;
  const sub = getSubcategory(subId)!;
  const cat = getCategory(sub.category);
  const c = vibeColors(cat.id);
  const SubIcon = subIcons[subId];
  const location = { lat: s.lat, lng: s.lng, address: s.address || `${s.city}, Togo` };
  const distanceKm = haversineKm(origin, location);
  const nearby = nearbyInSub(s, 4);
  const region = regionName(s.region);

  const about =
    s.about?.[lang] ??
    v.aboutOpenData.replace('{sub}', sub.label[lang]).replace('{city}', s.city || (region ? l(region) : 'Togo'));
  const source =
    s.source === 'editorial' ? v.sourceEditorial : s.source === 'sample' ? v.sourceSample : v.sourceOverture;

  return (
    <View className="flex-1 bg-sand">
      <StatusBar style="light" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}>
        {/* Header */}
        <View style={{ paddingTop: insets.top + 64, paddingHorizontal: gutterFor(width) }} className="overflow-hidden rounded-b-4xl pb-8">
          <LinearGradient colors={[c.solid, c.text]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          <AfroPattern opacity={0.1} size={30} />
          <VibeBadge Icon={SubIcon} bg="#FFFFFF" color={c.solid} haloColor="#FFFFFF" size={84} radius={28} enterDelay={60} float halo />
          <Animated.View entering={FadeInUp.delay(140).duration(420)} className="mt-5 flex-row flex-wrap items-center gap-1.5">
            <Pressable
              onPress={() => navigation.navigate('Vibe', { category: cat.id })}
              accessibilityRole="link"
              className="flex-row items-center gap-1 rounded-full bg-white/20 px-2.5 py-1"
            >
              {(() => {
                const CatIcon = categoryIcons[cat.id];
                return <CatIcon size={12} color="#FFFFFF" />;
              })()}
              <Text className="font-sans-semibold text-[11px] text-white">{cat.label[lang]}</Text>
            </Pressable>
            <ChevronRight size={12} color="rgba(255,255,255,0.7)" />
            <Pressable
              onPress={() => navigation.navigate('Vibe', { category: cat.id, sub: subId })}
              accessibilityRole="link"
              className="rounded-full bg-white/20 px-2.5 py-1"
            >
              <Text className="font-sans-semibold text-[11px] text-white">{sub.label[lang]}</Text>
            </Pressable>
          </Animated.View>
          <Animated.Text
            entering={FadeInUp.delay(200).duration(420)}
            accessibilityRole="header"
            className="mt-3 font-display text-[30px] leading-9 text-white"
          >
            {s.name}
          </Animated.Text>
          <Animated.Text entering={FadeInUp.delay(260).duration(420)} className="mt-1 font-sans text-[14px] text-white/85">
            {[...new Set([s.city, region ? l(region) : ''])].filter(Boolean).join(' · ')}
          </Animated.Text>
          <View className="mt-4 flex-row flex-wrap gap-1.5">
            <Tag
              Icon={s.source === 'overture' ? Database : Sparkles}
              text={s.source === 'overture' ? v.openData : s.source === 'sample' ? v.sample : s.when ? v.editorial : s.sub === 'sacred-historic' ? v.landmark : v.guideNote}
            />
            {s.approx && <Tag Icon={MapPinned} text={v.approx} />}
          </View>
        </View>

        <View style={{ paddingHorizontal: gutterFor(width) }} className="gap-4 pt-5">
          {/* Season for events */}
          {s.when && (
            <Animated.View entering={FadeInDown.delay(120).duration(420)}>
              <Card>
                <View className="flex-row items-center gap-3">
                  <View style={{ backgroundColor: c.tint }} className="h-11 w-11 items-center justify-center rounded-2xl">
                    <CalendarDays size={20} color={c.solid} />
                  </View>
                  <View className="flex-1">
                    <Text className="font-sans-bold text-[11px] uppercase tracking-wider text-ink-500">{v.when}</Text>
                    <Text className="font-sans-bold text-[16px] text-ink">{s.when[lang]}</Text>
                  </View>
                </View>
                <Text className="mt-2.5 font-sans text-[12px] leading-5 text-ink-500">{v.datesNote}</Text>
              </Card>
            </Animated.View>
          )}

          {/* About */}
          <Animated.View entering={FadeInDown.delay(180).duration(420)}>
            <Card>
              <Text className="font-sans-bold text-[11px] uppercase tracking-wider text-ink-500">{v.about}</Text>
              <Text className="mt-1.5 font-sans text-[15px] leading-6 text-ink-800">{about}</Text>
              {s.approx && (
                <View style={{ backgroundColor: c.tint }} className="mt-3 flex-row gap-2 rounded-2xl p-3">
                  <MapPinned size={15} color={c.text} />
                  <Text style={{ color: c.text }} className="flex-1 font-sans-medium text-[12px] leading-5">
                    {s.source === 'editorial' ? v.approxTownNote : v.approxNote}
                  </Text>
                </View>
              )}
            </Card>
          </Animated.View>

          {/* Contact and directions */}
          <Animated.View entering={FadeInDown.delay(240).duration(420)} className="flex-row flex-wrap gap-2">
            <Action
              Icon={Navigation}
              label={v.directions}
              primary
              onPress={() => Linking.openURL(directionsUrl(location))}
            />
            {s.phone && (
              <Action
                Icon={Phone}
                label={v.call}
                onPress={() => openContact(telUrl(s.phone!), false, { title: v.unverifiedTitle, body: v.unverifiedBody })}
              />
            )}
            {s.website && <Action Icon={Globe} label={v.website} onPress={() => Linking.openURL(s.website!)} />}
            {s.social && <Action Icon={Link2} label={v.social} onPress={() => Linking.openURL(s.social!)} />}
          </Animated.View>
          {(s.phone || s.website || s.social) && (
            <Card>
              <Text className="font-sans-bold text-[11px] uppercase tracking-wider text-ink-500">{v.contact}</Text>
              {s.phone && <ContactLine Icon={Phone} text={s.phone} />}
              {s.website && <ContactLine Icon={Globe} text={prettyUrl(s.website)} />}
              {s.social && <ContactLine Icon={Link2} text={prettyUrl(s.social)} />}
              {s.address ? <ContactLine Icon={MapPinned} text={s.address} /> : null}
            </Card>
          )}

          {/* Mini map */}
          <View>
            <Text className="mb-2 font-sans-bold text-[16px] text-ink">{v.onMap}</Text>
            <LocationCard
              place={{ id: s.id, region: s.region, location }}
              Icon={SubIcon}
              pinColor={c.solid}
              iconColor="#FFFFFF"
              origin={origin}
              isUserLocation={isUserLocation}
              distanceKm={distanceKm}
              onOpenMap={() => navigation.navigate('SmartMap', { focus: { kind: 'spot', id: s.id } })}
            />
          </View>

          {/* More of the same kind nearby */}
          {nearby.length > 0 && (
            <View>
              <Text className="mb-2 font-sans-bold text-[16px] text-ink">{v.nearby.replace('{sub}', sub.label[lang])}</Text>
              <View className="gap-3">
                {nearby.map(({ listing, distanceKm: d }) => (
                  <VibeRow
                    key={listing.key}
                    listing={listing}
                    hideSub
                    distanceKm={d}
                    onPress={() => navigation.dispatch(StackActions.push('Detail', { kind: listing.kind, id: listing.id }))}
                  />
                ))}
              </View>
            </View>
          )}

          {/* Source */}
          <View className="flex-row gap-2.5 rounded-3xl border border-sand-200 p-4">
            <Info size={16} color={palette.ink[500]} />
            <View className="flex-1">
              <Text className="font-sans-bold text-[12px] text-ink-600">{v.sourceTitle}</Text>
              <Text className="mt-1 font-sans text-[12px] leading-5 text-ink-500">{source}</Text>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Floating back and save */}
      <View style={{ top: insets.top + 8 }} className="absolute left-4 right-4 flex-row justify-between">
        <Pressable
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel={v.back}
          className="h-11 w-11 items-center justify-center rounded-full bg-white/25"
        >
          <ChevronLeft size={22} color="#FFFFFF" />
        </Pressable>
        <SaveButton kind="spot" id={s.id} size={44} />
      </View>
    </View>
  );
}

function Card({ children }: { children: ReactNode }) {
  return (
    <View style={shadows.card} className="rounded-3xl bg-white p-4">
      {children}
    </View>
  );
}

function Tag({ Icon, text }: { Icon: LucideIcon; text: string }) {
  return (
    <View className="flex-row items-center gap-1 rounded-full bg-black/20 px-2.5 py-1">
      <Icon size={12} color="#FFFFFF" />
      <Text className="font-sans-semibold text-[11px] text-white">{text}</Text>
    </View>
  );
}

function Action({ Icon, label, onPress, primary }: { Icon: LucideIcon; label: string; onPress: () => void; primary?: boolean }) {
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={label}
      style={primary ? undefined : shadows.card}
      className={`h-12 flex-row items-center gap-2 rounded-full px-4 ${primary ? 'bg-forest' : 'bg-white'}`}
    >
      <Icon size={16} color={primary ? '#FFFFFF' : palette.forest.DEFAULT} />
      <Text className={`font-sans-bold text-[14px] ${primary ? 'text-white' : 'text-forest'}`}>{label}</Text>
    </PressableScale>
  );
}

function ContactLine({ Icon, text }: { Icon: LucideIcon; text: string }) {
  return (
    <View className="mt-2.5 flex-row items-start gap-2.5">
      <Icon size={15} color={palette.ink[500]} />
      <Text selectable className="flex-1 font-sans text-[13px] leading-5 text-ink-800">
        {text}
      </Text>
    </View>
  );
}
