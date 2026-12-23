import { useNavigation } from '@react-navigation/native';
import * as AppleAuthentication from 'expo-apple-authentication';
import { LinearGradient } from 'expo-linear-gradient';
import * as Network from 'expo-network';
import { StatusBar } from 'expo-status-bar';
import { Mail, RotateCw, Smartphone, WifiOff } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../auth/AuthProvider';
import type { AuthMethod } from '../../auth/config';
import { AfroPattern } from '../../components/AfroPattern';
import { AuthButton, ErrorText, authErrorMessage } from '../../components/auth/AuthUI';
import { BrandMark } from '../../components/BrandMark';
import { FlagStripe } from '../../components/ui';
import { PRIVACY_URL } from '../../config/app';
import { useI18n } from '../../i18n/I18nProvider';
import { FORM_MAX, readable } from '../../theme/layout';
import { palette } from '../../theme/palette';
import { shadows } from '../../theme/shadows';

/**
 * Offline only when the phone says it has no connection at all. "Internet not reachable" is a
 * guess that is often wrong (captive portals, slow checks), and sign-in is mandatory, so the
 * person may always try: a send that really cannot go out reports `network`.
 */
async function isOffline(): Promise<boolean> {
  try {
    const state = await Network.getNetworkStateAsync();
    return state.isConnected === false;
  } catch {
    return false;
  }
}

/** First screen for anyone signed out: the brand, one button per sign-in method, the legal links. */
export function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { width } = useWindowDimensions();
  // Phones: brand fills the top, sign-in card at the bottom. Tablets: both centred together.
  const tablet = width >= 700;
  const { t } = useI18n();
  const w = t.auth.welcome;
  const { methods, signInWithGoogle, signInWithApple } = useAuth();

  const [offline, setOffline] = useState(false);
  const [checking, setChecking] = useState(false);
  const [pending, setPending] = useState<AuthMethod | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);

  useEffect(() => {
    let live = true;
    isOffline().then((off) => live && setOffline(off));
    return () => {
      live = false;
    };
  }, []);

  const retry = async () => {
    setChecking(true);
    setOffline(await isOffline());
    setChecking(false);
  };

  const withProvider = async (method: 'google' | 'apple') => {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(method);
    setError(null);
    try {
      // Null means the person cancelled: stay here quietly.
      await (method === 'google' ? signInWithGoogle() : signInWithApple());
    } catch (e) {
      setError(authErrorMessage(t, e));
    } finally {
      inFlight.current = false;
      setPending(null);
    }
  };

  const openPrivacy = () => (PRIVACY_URL ? Linking.openURL(PRIVACY_URL) : navigation.navigate('Legal', { doc: 'privacy' }));
  const openTerms = () => navigation.navigate('Legal', { doc: 'terms' });

  const busy = pending !== null;
  // The first code method is the main action; a second one is outlined so the card stays calm.
  const firstCodeMethod = methods.find((m) => m === 'phone' || m === 'email');

  const button = (method: AuthMethod) => {
    switch (method) {
      case 'google':
        return (
          <AuthButton
            key={method}
            label={w.google}
            variant="outline"
            busy={pending === 'google'}
            disabled={busy}
            onPress={() => withProvider('google')}
          />
        );
      case 'apple':
        if (Platform.OS !== 'ios') return null;
        return (
          <View key={method} pointerEvents={busy ? 'none' : 'auto'} style={{ opacity: busy && pending !== 'apple' ? 0.45 : 1 }}>
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
              buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
              cornerRadius={28}
              style={{ height: 56, width: '100%' }}
              onPress={() => withProvider('apple')}
            />
          </View>
        );
      case 'phone':
        return (
          <AuthButton
            key={method}
            label={w.phone}
            Icon={Smartphone}
            variant={firstCodeMethod === 'phone' ? 'primary' : 'outline'}
            disabled={busy}
            onPress={() => navigation.navigate('Phone')}
          />
        );
      case 'email':
        return (
          <AuthButton
            key={method}
            label={w.email}
            Icon={Mail}
            variant={firstCodeMethod === 'email' ? 'primary' : 'outline'}
            disabled={busy}
            onPress={() => navigation.navigate('Email')}
          />
        );
    }
  };

  return (
    <View className="flex-1 bg-forest-900">
      <StatusBar style="light" />
      <LinearGradient
        colors={[palette.forest[700], palette.forest[800], palette.forest[900]]}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
      />
      <AfroPattern color={palette.gold.DEFAULT} opacity={0.06} size={40} />
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={[readable, { maxWidth: FORM_MAX, flexGrow: 1 }]} className={`px-4 ${tablet ? 'justify-center' : ''}`}>
          <Animated.View entering={FadeInDown.duration(520)} className={`items-center justify-center ${tablet ? 'pb-10' : 'flex-1 py-8'}`}>
            <BrandMark size={tablet ? 128 : 104} />
            <Text accessibilityRole="header" className="mt-3 text-center font-display-bold text-[34px] leading-[41px] text-white">
              {w.title}
            </Text>
            <Text className="mt-2 text-center font-sans-medium text-[16px] leading-6 text-forest-100">{w.tagline}</Text>
            <FlagStripe className="mt-4" />
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(120).duration(520)} style={shadows.float} className="rounded-[32px] bg-sand px-4 pb-5 pt-6">
            {offline ? (
              <View className="items-center">
                <View className="h-14 w-14 items-center justify-center rounded-full bg-gold-50">
                  <WifiOff size={26} color={palette.gold[700]} />
                </View>
                <Text accessibilityRole="header" className="mt-3 text-center font-display text-[22px] text-ink">
                  {w.offlineTitle}
                </Text>
                <Text className="mt-1.5 text-center font-sans text-[14px] leading-[21px] text-ink-600">{w.offlineBody}</Text>
                <View className="mt-5 gap-3 self-stretch">
                  <AuthButton label={w.retry} Icon={RotateCw} busy={checking} onPress={retry} />
                  <AuthButton label={w.tryAnyway} variant="outline" disabled={checking} onPress={() => setOffline(false)} />
                </View>
              </View>
            ) : (
              <>
                <Text className="text-center font-display text-[22px] text-ink">{w.signIn}</Text>
                <Text className="mb-5 mt-1 text-center font-sans text-[14px] leading-5 text-ink-600">{w.signInBody}</Text>
                <View className="gap-3">{methods.map(button)}</View>
                <ErrorText message={error} />
              </>
            )}
            <Text className="mt-5 text-center font-sans text-[12px] leading-[18px] text-ink-500">
              {w.legalBefore}
              <Text accessibilityRole="link" onPress={openTerms} className="font-sans-semibold text-forest underline">
                {w.terms}
              </Text>
              {w.legalMiddle}
              <Text accessibilityRole="link" onPress={openPrivacy} className="font-sans-semibold text-forest underline">
                {w.privacy}
              </Text>
              {w.legalAfter}
            </Text>
          </Animated.View>
        </View>
      </ScrollView>
    </View>
  );
}
