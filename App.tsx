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
import { AuthProvider, useAuth } from './src/auth/AuthProvider';
import { LaunchIntro } from './src/components/LaunchIntro';
import { I18nProvider } from './src/i18n/I18nProvider';
import { RootNavigator } from './src/navigation/RootNavigator';
import { FavoritesProvider } from './src/state/FavoritesProvider';
import { LocationProvider } from './src/state/LocationProvider';
import { ReviewsProvider } from './src/state/ReviewsProvider';
import { SettingsProvider } from './src/state/SettingsProvider';
import { useFinishedSignOut } from './src/sync/signingOut';
import { SyncProvider } from './src/sync/SyncProvider';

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

  const fontsReady = fontsLoaded || !!fontError;

  // Auth sits under the language (sign-in screens are translated) and above everything that
  // holds a person's data. It starts reading the session while the fonts load.
  return (
    <SafeAreaProvider>
      <I18nProvider>
        <AuthProvider>
          <Shell fontsReady={fontsReady} />
        </AuthProvider>
      </I18nProvider>
    </SafeAreaProvider>
  );
}

/**
 * The launch intro stays up until the fonts are in, we know whether someone is signed in, and a
 * sign-out the last run left unfinished has wiped the phone.
 */
function Shell({ fontsReady }: { fontsReady: boolean }) {
  const { status } = useAuth();
  const signOutFinished = useFinishedSignOut();
  const ready = fontsReady && status !== 'loading' && signOutFinished;
  const [introDone, setIntroDone] = useState(false);
  const finishIntro = useCallback(() => setIntroDone(true), []);

  return (
    <View className="flex-1">
      {/* The app mounts under the intro once ready, so its first screen is drawn when it fades. */}
      {ready ? <AppTree /> : null}
      {introDone ? null : <LaunchIntro ready={ready} onDone={finishIntro} />}
    </View>
  );
}

function AppTree() {
  return (
    <SettingsProvider>
      <FavoritesProvider>
        <ReviewsProvider>
          {/* Inside the data it keeps in the person's account. */}
          <SyncProvider>
            <LocationProvider>
              <AfiwaProvider>
                <RootNavigator />
              </AfiwaProvider>
            </LocationProvider>
          </SyncProvider>
        </ReviewsProvider>
      </FavoritesProvider>
    </SettingsProvider>
  );
}
