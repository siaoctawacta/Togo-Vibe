import { MessageCircle, Navigation, Phone } from 'lucide-react-native';
import { Alert, Linking, Platform, Text, View } from 'react-native';
import { telUrl, whatsappUrl } from '../../data/contact';
import { directionsUrl } from '../../data/geo';
import type { Restaurant } from '../../data/types';
import { useI18n } from '../../i18n/I18nProvider';
import { palette } from '../../theme/palette';
import { PressableScale } from '../PressableScale';

/**
 * Opens a call or chat. Numbers not yet confirmed with the business
 * (`contact.verified`) ask first: sample numbers may reach a stranger.
 */
export function useOpenContact() {
  const { t } = useI18n();
  /** `copy` replaces the default warning (e.g. numbers from open data rather than samples). */
  return (url: string, verified?: boolean, copy?: { title: string; body: string }) => {
    if (verified) {
      Linking.openURL(url);
      return;
    }
    const { cancel } = t.restaurants;
    const unverifiedTitle = copy?.title ?? t.restaurants.unverifiedTitle;
    const unverifiedBody = copy?.body ?? t.restaurants.unverifiedBody;
    if (Platform.OS === 'web') {
      if (window.confirm(`${unverifiedTitle}\n\n${unverifiedBody}`)) Linking.openURL(url);
      return;
    }
    Alert.alert(unverifiedTitle, unverifiedBody, [
      { text: cancel, style: 'cancel' },
      { text: t.restaurants.continue, onPress: () => Linking.openURL(url) },
    ]);
  };
}

/** Direct WhatsApp / phone call / Google Maps directions for a restaurant. */
export function ContactActions({ restaurant: r, size = 'md' }: { restaurant: Restaurant; size?: 'sm' | 'md' }) {
  const { t } = useI18n();
  const open = useOpenContact();
  const h = size === 'sm' ? 'h-10' : 'h-12';
  const text = size === 'sm' ? 'text-[13px]' : 'text-[14px]';
  const icon = size === 'sm' ? 15 : 17;
  const message = t.restaurants.whatsappMessage.replace('{name}', r.name);

  return (
    <View className="flex-row gap-2">
      <PressableScale
        onPress={() => open(whatsappUrl(r.contact.whatsapp, message), r.contact.verified)}
        accessibilityRole="link"
        accessibilityLabel={`${t.restaurants.whatsapp} ${r.name}`}
        className={`${h} flex-1 flex-row items-center justify-center gap-1.5 rounded-full bg-whatsapp-50`}
      >
        <MessageCircle size={icon} color={palette.whatsapp[700]} />
        <Text className={`font-sans-bold ${text} text-whatsapp-700`}>{t.restaurants.whatsapp}</Text>
      </PressableScale>
      <PressableScale
        onPress={() => open(telUrl(r.contact.phone), r.contact.verified)}
        accessibilityRole="link"
        accessibilityLabel={`${t.restaurants.call} ${r.name} ${r.contact.phone}`}
        className={`${h} flex-1 flex-row items-center justify-center gap-1.5 rounded-full bg-forest`}
      >
        <Phone size={icon} color="#FFFFFF" />
        <Text className={`font-sans-bold ${text} text-white`}>{t.restaurants.call}</Text>
      </PressableScale>
      <PressableScale
        onPress={() => Linking.openURL(directionsUrl(r.location))}
        accessibilityRole="link"
        accessibilityLabel={`${t.restaurants.directions}: ${r.name}`}
        className={`${h} aspect-square items-center justify-center rounded-full border border-forest-200 bg-white`}
      >
        <Navigation size={icon} color={palette.forest.DEFAULT} />
      </PressableScale>
    </View>
  );
}
