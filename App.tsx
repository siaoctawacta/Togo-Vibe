import './global.css';
import './src/theme/interop';

// Per-weight imports so only these six font files ship (the package index pulls all 36).
import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces/600SemiBold';
import { Fraunces_700Bold } from '@expo-google-fonts/fraunces/700Bold';
import { PlusJakartaSans_400Regular } from '@expo-google-fonts/plus-jakarta-sans/400Regular';
import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AfiwaProvider } from './src/afiwa/AfiwaProvider';
import { LaunchIntro } from './src/components/LaunchIntro';
import { I18nProvider } from './src/i18n/I18nProvider';
import { RootNavigator } from './src/navigation/RootNavigator';
import { FavoritesProvider } from './src/state/FavoritesProvider';
import { LocationProvider } from './src/state/LocationProvider';
import { ReviewsProvider } from './src/state/ReviewsProvider';
import { SettingsProvider } from './src/state/SettingsProvider';

// Keep the native splash up until LaunchIntro has drawn its first frame (it hides it then).
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    Fraunces_600SemiBold,
    Fraunces_700Bold,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });

  const ready = fontsLoaded || !!fontError;
  const [introDone, setIntroDone] = useState(false);
  const finishIntro = useCallback(() => setIntroDone(true), []);

  return (
    <View className="flex-1">
      {/* The app mounts under the intro as soon as fonts are in, so Home is ready when it fades. */}
      {ready ? <AppTree /> : null}
      {introDone ? null : <LaunchIntro ready={ready} onDone={finishIntro} />}
    </View>
  );
}

function AppTree() {
  return (
    <SafeAreaProvider>
      <I18nProvider>
        <SettingsProvider>
          <FavoritesProvider>
            <ReviewsProvider>
              <LocationProvider>
                <AfiwaProvider>
                  <RootNavigator />
                </AfiwaProvider>
              </LocationProvider>
            </ReviewsProvider>
          </FavoritesProvider>
        </SettingsProvider>
      </I18nProvider>
    </SafeAreaProvider>
  );
}
