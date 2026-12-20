import { Activity, Bell } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../../i18n/I18nProvider';
import { palette } from '../../theme/palette';
import { FlagStripe } from '../ui';

/** Brand row floating over the hero: logo, greeting, language switch, alerts. */
export function HomeHeader() {
  const insets = useSafeAreaInsets();
  const { t, lang, setLang } = useI18n();

  return (
    <View
      style={{ paddingTop: insets.top + 10 }}
      className="absolute left-0 right-0 top-0 flex-row items-center justify-between px-5"
      pointerEvents="box-none"
    >
      <View className="flex-row items-center gap-2.5">
        <View className="h-10 w-10 items-center justify-center rounded-2xl bg-gold">
          <Activity size={22} color={palette.forest[900]} strokeWidth={2.6} />
        </View>
        <View>
          <Text className="font-display-bold text-[19px] leading-6 text-white">TogoPulse</Text>
          <View className="flex-row items-center gap-1.5">
            <FlagStripe />
            <Text className="font-sans-medium text-[11px] text-white/80">
              {t.home.greeting} {t.home.greetingSub}
            </Text>
          </View>
        </View>
      </View>

      <View className="flex-row items-center gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={lang === 'en' ? 'Passer en français' : 'Switch to English'}
          onPress={() => setLang(lang === 'en' ? 'fr' : 'en')}
          className="h-10 flex-row items-center rounded-full border border-white/25 bg-white/15 px-1"
        >
          {(['en', 'fr'] as const).map((code) => (
            <View
              key={code}
              className={`h-8 items-center justify-center rounded-full px-2.5 ${lang === code ? 'bg-white' : ''}`}
            >
              <Text
                className={`font-sans-bold text-[11px] uppercase ${lang === code ? 'text-forest-900' : 'text-white'}`}
              >
                {code}
              </Text>
            </View>
          ))}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Notifications"
          className="h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-white/15"
        >
          <Bell size={18} color="#FFFFFF" />
          <View className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full border border-white bg-scarlet" />
        </Pressable>
      </View>
    </View>
  );
}
