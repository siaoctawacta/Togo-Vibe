import AsyncStorage from '@react-native-async-storage/async-storage';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentType } from 'react';
import { Alert, Text, type AlertButton } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '../auth/AuthProvider';
import { AuthError, type AuthUser } from '../auth/backend';
import { I18nProvider } from '../i18n/I18nProvider';
import { ProfileScreen } from '../screens/ProfileScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { FavoritesProvider } from '../state/FavoritesProvider';
import { LocationProvider } from '../state/LocationProvider';
import { ReviewsProvider } from '../state/ReviewsProvider';
import { DEFAULT_SETTINGS, SettingsProvider } from '../state/SettingsProvider';
import { KEYS } from '../state/storage';
import { clearDirty, markDirty, SECTIONS } from '../sync/dirty';
import type { Remote } from '../sync/remote';
import { SyncProvider } from '../sync/SyncProvider';
import { fakeBackend } from './fakeBackend';

// No Supabase project in tests; this also keeps its "Supabase is off" warning out of the output.
jest.mock('../auth/supabaseClient', () => ({ supabase: null }));
jest.mock('expo-notifications', () => ({ getPermissionsAsync: async () => ({ granted: false, canAskAgain: true }) }));
jest.mock('expo-store-review', () => ({ isAvailableAsync: async () => false, requestReview: async () => {} }));
// Settings has a "clear the chat" row; the conversation itself ends with the session (afiwaReset.test).
jest.mock('../afiwa/AfiwaProvider', () => ({ useAfiwa: () => ({ reset: () => {} }) }));

const ama: AuthUser = { id: 'u1', method: 'phone', phone: '+22890123456', name: 'Ama' };

const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});

beforeEach(async () => {
  jest.useFakeTimers();
  alert.mockClear();
  await AsyncStorage.clear();
  await clearDirty(SECTIONS);
  await AsyncStorage.multiSet([
    [KEYS.owner, JSON.stringify('u1')],
    [KEYS.favorites, JSON.stringify(['place:fazao'])],
  ]);
});
afterEach(() => {
  jest.useRealTimers();
});

const settle = (ms = 0) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
    for (let i = 0; i < 20; i++) await jest.advanceTimersByTimeAsync(0);
  });

/** An account holding one saved place; `offline` makes every call fail. */
function fakeRemote(accountLang: 'en' | 'fr') {
  const state = { offline: false };
  const check = () => {
    if (state.offline) throw new Error('offline');
  };
  const remote: Remote = {
    fetchAccount: async () => {
      check();
      return {
        favorites: ['place:fazao'],
        reviews: [],
        settings: DEFAULT_SETTINGS,
        profile: { name: '', since: '2026-01-01' },
        lang: accountLang,
      };
    },
    pushAccount: async () => check(),
  };
  return { remote, state };
}

const Stack = createNativeStackNavigator<{ Screen: undefined }>();

/** The screen while signed in, as behind the navigator's auth gate. */
function Gate({ screen: Screen }: { screen: ComponentType }) {
  const { status } = useAuth();
  if (status !== 'signedIn') return <Text>{status}</Text>;
  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Screen" component={Screen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

async function renderScreen(Screen: ComponentType, { user = ama, lang = 'en' as 'en' | 'fr', offline = false } = {}) {
  const fake = fakeBackend(user);
  const server = fakeRemote(lang);
  server.state.offline = offline;
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <I18nProvider initialLang={lang}>
        <AuthProvider backend={fake.backend} methods={['phone', 'email']}>
          <SettingsProvider>
            <FavoritesProvider>
              <ReviewsProvider>
                <SyncProvider remote={server.remote}>
                  <LocationProvider>
                    <Gate screen={Screen} />
                  </LocationProvider>
                </SyncProvider>
              </ReviewsProvider>
            </FavoritesProvider>
          </SettingsProvider>
        </AuthProvider>
      </I18nProvider>
    </SafeAreaProvider>,
  );
  await settle();
  const count = (name: string) => fake.calls.filter((c) => c[0] === name).length;
  return { ...fake, server, count };
}

const row = (name: RegExp) => screen.getByRole('button', { name });
const storedFavorites = async () => JSON.parse((await AsyncStorage.getItem(KEYS.favorites)) ?? '[]');

/** Presses the destructive button of the last confirm. */
async function confirmLast() {
  const buttons = alert.mock.calls.at(-1)?.[2] as AlertButton[];
  await act(async () => {
    buttons.find((b) => b.style === 'destructive')?.onPress?.();
  });
  await settle();
}

/** Edits that cannot be sent: the account goes offline, then sections are marked changed. */
async function unsent(server: ReturnType<typeof fakeRemote>, ...sections: (typeof SECTIONS)[number][]) {
  server.state.offline = true;
  await act(async () => sections.forEach((s) => markDirty(s)));
  await settle();
}

test('settings shows the signed-in phone number', async () => {
  await renderScreen(SettingsScreen);
  expect(screen.getByText('+228 90 12 34 56')).toBeOnTheScreen();
});

test.each([
  [{ id: 'u1', method: 'email', email: 'ama@example.com', name: 'Ama' } as const, 'ama@example.com'],
  [{ id: 'u1', method: 'google', email: 'ama@example.com', name: 'Ama' } as const, 'Google'],
  [{ id: 'u1', method: 'apple', name: 'Ama' } as const, 'Apple'],
])('settings shows how %o signed in', async (user, shown) => {
  await renderScreen(SettingsScreen, { user });
  expect(screen.getByText(shown)).toBeOnTheScreen();
});

test('erase all row is gone', async () => {
  await renderScreen(SettingsScreen);
  expect(screen.queryByText('Erase all my data')).not.toBeOnTheScreen();
  expect(screen.getByText('Clear saved places')).toBeOnTheScreen();
});

test('clearing saved places says it deletes them from the account', async () => {
  await renderScreen(SettingsScreen);
  await fireEvent.press(row(/^Clear saved places/));
  expect(alert.mock.calls.at(-1)?.[1]).toBe('This removes all 1 saved items from your account.');
});

test('sign out with nothing left to send signs out once and wipes', async () => {
  const { count } = await renderScreen(SettingsScreen);
  await fireEvent.press(row(/^Sign out$/));
  await settle();
  expect(alert).not.toHaveBeenCalled();
  expect(count('signOut')).toBe(1);
  expect(await storedFavorites()).toEqual([]);
  expect(screen.getByText('signedOut')).toBeOnTheScreen();
});

test('sign out with unsent changes asks first', async () => {
  const { server, count } = await renderScreen(SettingsScreen);
  await unsent(server, 'favorites', 'profile');
  await fireEvent.press(row(/^Sign out$/));
  await settle();
  expect(alert.mock.calls.at(-1)?.[1]).toBe('2 changes not saved yet. Sign out anyway?');
  expect(count('signOut')).toBe(0);
  expect(await storedFavorites()).toEqual(['place:fazao']);
  // Cancelled or not yet answered: the row can be used again.
  expect(row(/^Sign out$/)).not.toBeDisabled();

  await confirmLast();
  expect(count('signOut')).toBe(1);
  expect(await storedFavorites()).toEqual([]);
});

test.each([
  ['en', /^Sign out$/, '1 change not saved yet. Sign out anyway?'],
  ['fr', /^Se déconnecter$/, '1 modification pas encore enregistrée. Se déconnecter quand même ?'],
] as const)('one unsent change is singular (%s)', async (lang, name, message) => {
  const { server } = await renderScreen(SettingsScreen, { lang });
  await unsent(server, 'favorites');
  await fireEvent.press(row(name));
  await settle();
  expect(alert.mock.calls.at(-1)?.[1]).toBe(message);
});

test('sign out offline with nothing to lose does not ask about zero changes', async () => {
  // The account was never read, so the sync fails; nothing is waiting to be sent.
  const { count } = await renderScreen(SettingsScreen, { offline: true });
  await fireEvent.press(row(/^Sign out$/));
  await settle();
  expect(alert).not.toHaveBeenCalled();
  expect(count('signOut')).toBe(1);
});

test('the account rows are disabled while signing out, and a second press does nothing', async () => {
  const { backend, count } = await renderScreen(SettingsScreen);
  const signOut = backend.signOut;
  let release = () => {};
  const gate = new Promise<void>((r) => (release = r));
  backend.signOut = async () => {
    await gate;
    await signOut();
  };
  await fireEvent.press(row(/^Sign out$/));
  await settle();
  expect(row(/^Sign out$/)).toBeDisabled();
  expect(row(/^Delete my account/)).toBeDisabled();
  await fireEvent.press(row(/^Sign out$/));
  await act(async () => release());
  await settle();
  expect(count('signOut')).toBe(1);
});

test('delete account asks first, naming what is deleted', async () => {
  const { count } = await renderScreen(SettingsScreen);
  await fireEvent.press(row(/^Delete my account/));
  expect(alert.mock.calls.at(-1)?.[1]).toMatch(/name.*phone number or e-mail.*saved places.*reviews.*settings/);
  expect(count('deleteAccount')).toBe(0);
});

test('delete account failure keeps local data', async () => {
  const { backend, count } = await renderScreen(SettingsScreen);
  backend.deleteAccount = async () => {
    throw new AuthError('network');
  };
  await fireEvent.press(row(/^Delete my account/));
  await confirmLast();
  expect(alert.mock.calls.at(-1)?.[0]).toBe('No connection. Check your internet, then try again.');
  expect(count('signOut')).toBe(0);
  expect(await storedFavorites()).toEqual(['place:fazao']);
  expect(screen.getByText('+228 90 12 34 56')).toBeOnTheScreen();
  expect(row(/^Delete my account/)).not.toBeDisabled();
});

test('delete account success wipes the phone', async () => {
  const { server, count } = await renderScreen(SettingsScreen);
  // Unsent changes of a deleted account are dropped without asking.
  await unsent(server, 'favorites');
  await fireEvent.press(row(/^Delete my account/));
  await confirmLast();
  expect(count('deleteAccount')).toBe(1);
  expect(await storedFavorites()).toEqual([]);
  expect(await AsyncStorage.getItem(KEYS.owner)).toBeNull();
  expect(screen.getByText('signedOut')).toBeOnTheScreen();
});

async function editName(to: string) {
  await fireEvent.press(row(/Edit your name$/));
  await fireEvent.changeText(screen.getByLabelText('Your first name'), to);
  await fireEvent.press(row(/^Save$/));
  await settle();
}

test('profile saves the name to the account and says it is synced', async () => {
  const { calls } = await renderScreen(ProfileScreen);
  expect(screen.getByText('Synced to your account')).toBeOnTheScreen();
  await editName('  Afi ');
  expect(calls).toContainEqual(['setName', 'Afi']);
  expect(screen.getByText('Afi')).toBeOnTheScreen();
  expect(JSON.parse((await AsyncStorage.getItem(KEYS.profile))!).name).toBe('Afi');
});

test('profile name save failure keeps the old name', async () => {
  const { backend } = await renderScreen(ProfileScreen);
  backend.setName = async () => {
    throw new AuthError('network');
  };
  await editName('Afi');
  expect(alert.mock.calls.at(-1)?.[0]).toBe('No connection. Check your internet, then try again.');
  expect(screen.getByText('Ama')).toBeOnTheScreen();
  expect(JSON.parse((await AsyncStorage.getItem(KEYS.profile))!).name).toBe('Ama');
});

test('an empty name is not saved', async () => {
  const { count } = await renderScreen(ProfileScreen);
  await editName('   ');
  expect(count('setName')).toBe(0);
  expect(screen.getByText('Ama')).toBeOnTheScreen();
});

test.each([
  ['en', ['favorites'], '1 change waiting to sync'],
  ['en', ['favorites', 'profile'], '2 changes waiting to sync'],
  ['fr', ['favorites'], '1 modification en attente de synchronisation'],
  ['fr', ['favorites', 'reviews', 'profile'], '3 modifications en attente de synchronisation'],
] as const)('profile counts changes not synced yet (%s, %j)', async (lang, sections, text) => {
  const { server } = await renderScreen(ProfileScreen, { lang });
  await unsent(server, ...sections);
  expect(screen.getByText(text)).toBeOnTheScreen();
  expect(screen.queryByText(lang === 'en' ? 'Synced to your account' : 'Synchronisé avec votre compte')).not.toBeOnTheScreen();
});
