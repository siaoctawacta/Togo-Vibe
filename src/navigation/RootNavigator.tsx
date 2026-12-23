import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DefaultTheme, NavigationContainer, type Theme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../auth/AuthProvider';
import { CodeScreen } from '../screens/auth/CodeScreen';
import { EmailScreen } from '../screens/auth/EmailScreen';
import { NameScreen } from '../screens/auth/NameScreen';
import { PhoneScreen } from '../screens/auth/PhoneScreen';
import { WelcomeScreen } from '../screens/auth/WelcomeScreen';
import { DetailScreen } from '../screens/DetailScreen';
import { ExploreScreen } from '../screens/ExploreScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { HotelsScreen } from '../screens/HotelsScreen';
import { AfiwaScreen } from '../screens/AfiwaScreen';
import { AboutScreen } from '../screens/AboutScreen';
import { HelpScreen } from '../screens/HelpScreen';
import { LegalScreen } from '../screens/LegalScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { SavedScreen } from '../screens/SavedScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { RestaurantsScreen } from '../screens/RestaurantsScreen';
import { CategoryScreen } from '../screens/CategoryScreen';
import { SmartMapScreen } from '../screens/SmartMapScreen';
import { palette } from '../theme/palette';
import { TabBar } from './TabBar';
import type { AppStackParamList, TabParamList } from './types';

const Tab = createBottomTabNavigator<TabParamList>();
const Stack = createNativeStackNavigator<AppStackParamList>();

const theme: Theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: palette.forest.DEFAULT,
    background: palette.sand.DEFAULT,
    card: '#FFFFFF',
    text: palette.ink.DEFAULT,
    border: palette.sand[200],
    notification: palette.scarlet.DEFAULT,
  },
};

function Tabs() {
  return (
    <Tab.Navigator
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, animation: 'shift' }}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Explore" component={ExploreScreen} />
      <Tab.Screen name="Guide" component={AfiwaScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

/**
 * Root stack. Which screens exist depends on the auth state (React Navigation's conditional
 * screens), so nothing (deep link, back gesture, stale route) can reach the app while signed out:
 * - signed out: Welcome, Phone, Email, Code, and Legal for the privacy/terms links;
 * - signed in without a first name: Name only;
 * - otherwise: the tab shell + pages pushed over it. Detail is shared by places, restaurants and
 *   hotels ({ kind, id }).
 * While the session is still being read nothing renders; the launch intro covers that moment.
 */
export function RootNavigator() {
  const { status, needsName } = useAuth();
  if (status === 'loading') return null;

  return (
    <NavigationContainer theme={theme}>
      <Stack.Navigator screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
        {status === 'signedOut' ? (
          <Stack.Group navigationKey="signedOut">
            <Stack.Screen name="Welcome" component={WelcomeScreen} options={{ animation: 'fade' }} />
            <Stack.Screen name="Phone" component={PhoneScreen} />
            <Stack.Screen name="Email" component={EmailScreen} />
            <Stack.Screen name="Code" component={CodeScreen} />
            <Stack.Screen name="Legal" component={LegalScreen} />
          </Stack.Group>
        ) : needsName ? (
          <Stack.Screen name="Name" component={NameScreen} options={{ animation: 'fade', gestureEnabled: false }} />
        ) : (
          <Stack.Group navigationKey="signedIn">
            <Stack.Screen name="Tabs" component={Tabs} options={{ animation: 'fade' }} />
            <Stack.Screen name="Detail" component={DetailScreen} />
            <Stack.Screen name="Restaurants" component={RestaurantsScreen} />
            <Stack.Screen name="Hotels" component={HotelsScreen} />
            <Stack.Screen name="Vibe" component={CategoryScreen} />
            <Stack.Screen name="SmartMap" component={SmartMapScreen} options={{ animation: 'fade_from_bottom' }} />
            <Stack.Screen name="Saved" component={SavedScreen} />
            <Stack.Screen name="Settings" component={SettingsScreen} />
            <Stack.Screen name="Help" component={HelpScreen} />
            <Stack.Screen name="About" component={AboutScreen} />
            <Stack.Screen name="Legal" component={LegalScreen} />
          </Stack.Group>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
