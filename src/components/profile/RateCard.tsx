import { useNavigation } from '@react-navigation/native';
import { MessageSquareHeart, Star, Store } from 'lucide-react-native';
import { useEffect } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { SUPPORT_EMAIL } from '../../config/app';
import { useI18n } from '../../i18n/I18nProvider';
import { openMail } from '../../state/contact';
import { openStorePage } from '../../state/rating';
import { useSettings } from '../../state/SettingsProvider';
import { palette } from '../../theme/palette';
import { shadows } from '../../theme/shadows';
import { AfroPattern } from '../AfroPattern';
import { PressableScale } from '../PressableScale';
import { notify } from './SettingsUI';

function RateStar({ n, filled, onPress, label }: { n: number; filled: boolean; onPress: () => void; label: string }) {
  const scale = useSharedValue(1);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (filled && !reduced) scale.set(withSequence(withTiming(1.3, { duration: 120 }), withSpring(1, { damping: 8, stiffness: 260 })));
  }, [filled, reduced, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Pressable onPress={onPress} hitSlop={6} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: filled }} testID={`rate-${n}`}>
      <Animated.View style={style}>
        <Star size={36} color={palette.gold.DEFAULT} fill={filled ? palette.gold.DEFAULT : 'transparent'} strokeWidth={1.8} />
      </Animated.View>
    </Pressable>
  );
}

/**
 * "Enjoying TogoPulse?" Stars give the app a rating, saved with the account. Everyone
 * who rates gets the same button to the store page (stores forbid sending only
 * happy users there); a low score also offers a feedback email.
 */
export function RateCard() {
  const { t } = useI18n();
  const r = t.account.rate;
  const { profile, updateProfile } = useSettings();
  const navigation = useNavigation();
  const rating = profile.appRating ?? 0;
  const storeLabel = Platform.OS === 'ios' ? r.storeIos : r.storeAndroid;

  const rate = (n: number) => updateProfile({ appRating: n, ratedAt: new Date().toISOString() });
  const toStore = async () => {
    if (!(await openStorePage())) notify(r.notLive);
  };
  const improve = () => {
    if (SUPPORT_EMAIL) openMail(SUPPORT_EMAIL, t.account.help.feedbackSubject, `${rating}/5\n\n`);
    else navigation.navigate('Help');
  };

  return (
    <View style={shadows.float} className="mx-5 mt-6 overflow-hidden rounded-[28px] bg-forest-900 p-5">
      <AfroPattern color={palette.gold.DEFAULT} opacity={0.08} size={30} />
      <Text className="font-display text-[21px] text-white">{rating ? (rating >= 4 ? r.thanks.replace('{n}', String(rating)) : r.thanksLow) : r.title}</Text>
      {!rating && <Text className="mt-1 font-sans text-[13px] text-white/75">{r.body}</Text>}
      <View className="mt-4 flex-row justify-between px-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <RateStar key={n} n={n} filled={n <= rating} onPress={() => rate(n)} label={(n === 1 ? r.star : r.stars).replace('{n}', String(n))} />
        ))}
      </View>
      {rating > 0 && (
        <View className="mt-5 gap-2.5">
          {rating <= 3 && (
            <PressableScale onPress={improve} accessibilityRole="button" className="h-12 flex-row items-center justify-center gap-2 rounded-full bg-gold">
              <MessageSquareHeart size={17} color={palette.forest[900]} />
              <Text className="font-sans-bold text-[14px] text-forest-900">{r.improve}</Text>
            </PressableScale>
          )}
          <PressableScale
            onPress={toStore}
            accessibilityRole="link"
            className={`h-12 flex-row items-center justify-center gap-2 rounded-full ${rating >= 4 ? 'bg-gold' : 'border border-white/30'}`}
          >
            <Store size={17} color={rating >= 4 ? palette.forest[900] : 'white'} />
            <Text className={`font-sans-bold text-[14px] ${rating >= 4 ? 'text-forest-900' : 'text-white'}`}>{storeLabel}</Text>
          </PressableScale>
          <Text className="text-center font-sans text-[12px] leading-[17px] text-white/70">{r.storeHint}</Text>
        </View>
      )}
    </View>
  );
}
