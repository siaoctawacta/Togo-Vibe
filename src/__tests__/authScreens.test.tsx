import AsyncStorage from '@react-native-async-storage/async-storage';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Network from 'expo-network';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from '../auth/AuthProvider';
import { AuthError, type AuthUser } from '../auth/backend';
import type { AuthMethod, PhoneChannel } from '../auth/config';
import { I18nProvider } from '../i18n/I18nProvider';
import { RootNavigator } from '../navigation/RootNavigator';
import { FavoritesProvider } from '../state/FavoritesProvider';
import { ReviewsProvider } from '../state/ReviewsProvider';
import { DEFAULT_SETTINGS, SettingsProvider } from '../state/SettingsProvider';
import { KEYS } from '../state/storage';
import type { Remote } from '../sync/remote';
import { SyncProvider } from '../sync/SyncProvider';
import { CODE, fakeBackend, phoneUser } from './fakeBackend';

// No Supabase project in tests; this also keeps its "Supabase is off" warning out of the output.
jest.mock('../auth/supabaseClient', () => ({ supabase: null }));
jest.mock('expo-network', () => ({ getNetworkStateAsync: jest.fn() }));
// The map screens are imported by the navigator but never shown here; Jest has no native maps.
// Settings is never shown here; loading expo-notifications only prints an Expo Go warning.
jest.mock('expo-notifications', () => ({}));
jest.mock('react-native-maps', () => ({ __esModule: true, default: () => null, Marker: () => null }));
// Home needs every app provider; a stand-in is enough to see that the gate opened.
jest.mock('../screens/HomeScreen', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return { HomeScreen: () => createElement(Text, null, 'Home screen') };
});

const networkState = jest.mocked(Network.getNetworkStateAsync);
const online = { type: 'WIFI' as Network.NetworkStateType, isConnected: true, isInternetReachable: true };
const offlineState = { type: 'NONE' as Network.NetworkStateType, isConnected: false, isInternetReachable: false };

beforeEach(() => {
  jest.useFakeTimers();
  networkState.mockReset();
  networkState.mockResolvedValue(online);
});
afterEach(() => {
  jest.useRealTimers();
});

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

async function renderApp({
  user = null,
  methods = ['phone', 'email'],
  channels,
}: { user?: AuthUser | null; methods?: AuthMethod[]; channels?: PhoneChannel[] } = {}) {
  const fake = fakeBackend(user);
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <I18nProvider initialLang="en">
        <AuthProvider backend={fake.backend} methods={methods} channels={channels}>
          <RootNavigator />
        </AuthProvider>
      </I18nProvider>
    </SafeAreaProvider>,
  );
  return fake;
}

const button = (name: string | RegExp) => screen.getByRole('button', { name });

/** A promise the test settles by hand, to hold a request "in flight". */
function deferred<T = void>() {
  let resolve: (value: T) => void = () => {};
  let reject: (error: unknown) => void = () => {};
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

async function openEmailCode(fake: ReturnType<typeof fakeBackend>, email = 'a@b.co') {
  await fireEvent.press(button('Continue with e-mail'));
  await fireEvent.changeText(screen.getByLabelText('E-mail address'), email);
  await fireEvent.press(button('Send code'));
  await screen.findByText('Enter the code');
  return fake;
}

const codeField = () => screen.getByLabelText('Verification code, 6 digits');

test('signed-out user sees Welcome, not Home', async () => {
  await renderApp();
  expect(await screen.findByText('Welcome to TogoPulse')).toBeOnTheScreen();
  expect(screen.queryByText('Home screen')).not.toBeOnTheScreen();
});

test('signed-in user with a name goes straight to Home', async () => {
  await renderApp({ user: { ...phoneUser, name: 'Ama' } });
  expect(await screen.findByText('Home screen')).toBeOnTheScreen();
  expect(screen.queryByText('Welcome to TogoPulse')).not.toBeOnTheScreen();
});

test('signed-in user without a name only gets the Name screen', async () => {
  await renderApp({ user: phoneUser });
  expect(await screen.findByText('What should we call you?')).toBeOnTheScreen();
  expect(screen.queryByText('Home screen')).not.toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Back' })).not.toBeOnTheScreen();
  expect(button('Continue')).toBeDisabled();
  await fireEvent.changeText(screen.getByLabelText('First name'), '   ');
  expect(button('Continue')).toBeDisabled();
});

test('only configured methods show', async () => {
  await renderApp({ methods: ['email', 'phone'] });
  expect(await screen.findByRole('button', { name: 'Continue with phone' })).toBeOnTheScreen();
  expect(button('Continue with e-mail')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Continue with Google' })).not.toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Continue with Apple' })).not.toBeOnTheScreen();
});

test('Google shows when configured, and a cancelled sign-in stays on Welcome', async () => {
  await renderApp({ methods: ['google', 'email'] });
  await fireEvent.press(await screen.findByRole('button', { name: 'Continue with Google' }));
  expect(screen.getByText('Welcome to TogoPulse')).toBeOnTheScreen();
  expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
});

test('welcome shows offline notice', async () => {
  networkState.mockResolvedValue(offlineState);
  await renderApp({ methods: ['google', 'phone', 'email'] });
  expect(await screen.findByText('You are offline')).toBeOnTheScreen();
  expect(button('Try again')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: /^Continue with/ })).not.toBeOnTheScreen();

  networkState.mockResolvedValue(online);
  await fireEvent.press(button('Try again'));
  expect(await screen.findByRole('button', { name: 'Continue with e-mail' })).toBeOnTheScreen();
  expect(screen.queryByText('You are offline')).not.toBeOnTheScreen();
  expect(networkState).toHaveBeenCalledTimes(2);
});

test('an unknown internet reach is not called offline', async () => {
  networkState.mockResolvedValue({ type: 'WIFI' as Network.NetworkStateType, isConnected: true, isInternetReachable: false });
  await renderApp();
  expect(await screen.findByRole('button', { name: 'Continue with e-mail' })).toBeOnTheScreen();
  expect(screen.queryByText('You are offline')).not.toBeOnTheScreen();
});

test('offline, "Try anyway" shows the sign-in buttons, and a send reports no connection', async () => {
  networkState.mockResolvedValue(offlineState);
  const fake = await renderApp();
  await fireEvent.press(await screen.findByRole('button', { name: 'Try anyway' }));
  expect(screen.queryByText('You are offline')).not.toBeOnTheScreen();
  fake.backend.sendCode = async () => {
    throw new AuthError('network');
  };
  await fireEvent.press(button('Continue with e-mail'));
  await fireEvent.changeText(screen.getByLabelText('E-mail address'), 'a@b.co');
  await fireEvent.press(button('Send code'));
  expect(await screen.findByText('No connection. Check your internet, then try again.')).toBeOnTheScreen();
  expect(screen.queryByText('Enter the code')).not.toBeOnTheScreen();
});

test('French offline notice offers "Essayer quand même"', async () => {
  networkState.mockResolvedValue(offlineState);
  const fake = fakeBackend(null);
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <I18nProvider initialLang="fr">
        <AuthProvider backend={fake.backend} methods={['email']}>
          <RootNavigator />
        </AuthProvider>
      </I18nProvider>
    </SafeAreaProvider>,
  );
  expect(await screen.findByRole('button', { name: 'Essayer quand même' })).toBeOnTheScreen();
  expect(button('Réessayer')).toBeOnTheScreen();
});

test('phone with only SMS configured: no channel choice, the code goes by SMS', async () => {
  const fake = await renderApp({ channels: ['sms'] });
  await fireEvent.press(await screen.findByRole('button', { name: 'Continue with phone' }));
  expect(screen.queryByRole('button', { name: 'WhatsApp' })).not.toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'SMS' })).not.toBeOnTheScreen();
  expect(screen.queryByText('Get the code by')).not.toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText('Phone number'), '90 12 34 56');
  await fireEvent.press(button('Send code'));
  await screen.findByText('Enter the code');
  expect(screen.getByText('Sent by SMS to')).toBeOnTheScreen();
  expect(fake.calls).toEqual([['sendCode', 'sms', '+22890123456']]);
});

test('phone with only WhatsApp configured sends by WhatsApp', async () => {
  const fake = await renderApp({ channels: ['whatsapp'] });
  await fireEvent.press(await screen.findByRole('button', { name: 'Continue with phone' }));
  expect(screen.queryByRole('button', { name: 'SMS' })).not.toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText('Phone number'), '90123456');
  await fireEvent.press(button('Send code'));
  await screen.findByText('Enter the code');
  expect(fake.calls).toEqual([['sendCode', 'whatsapp', '+22890123456']]);
});

test('privacy and terms open before sign-in', async () => {
  await renderApp();
  await fireEvent.press(await screen.findByRole('link', { name: 'privacy policy' }));
  expect(await screen.findByText('Privacy policy')).toBeOnTheScreen();
});

test('phone flow: send code, verify, name, then Home', async () => {
  const fake = await renderApp();
  await fireEvent.press(await screen.findByRole('button', { name: 'Continue with phone' }));
  expect(button(/Country, Togo/)).toBeOnTheScreen();
  expect(button('Send code')).toBeDisabled();
  await fireEvent.changeText(screen.getByLabelText('Phone number'), '90 12 34 56');
  expect(screen.getByRole('button', { name: 'WhatsApp' })).toBeSelected();
  await fireEvent.press(button('Send code'));

  expect(await screen.findByText('Enter the code')).toBeOnTheScreen();
  expect(screen.getByText('+228 90 •• •• 56')).toBeOnTheScreen();
  await fireEvent.changeText(codeField(), CODE);

  expect(await screen.findByText('What should we call you?')).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText('First name'), 'Ama');
  await fireEvent.press(button('Continue'));
  expect(await screen.findByText('Home screen')).toBeOnTheScreen();
  expect(fake.calls).toEqual([
    ['sendCode', 'whatsapp', '+22890123456'],
    ['verifyCode', 'whatsapp', '+22890123456', CODE],
    ['setName', 'Ama'],
  ]);
});

test('phone: SMS can be chosen and is kept when changing the number', async () => {
  const fake = await renderApp();
  await fireEvent.press(await screen.findByRole('button', { name: 'Continue with phone' }));
  await fireEvent.press(button('SMS'));
  expect(button('SMS')).toBeSelected();
  await fireEvent.changeText(screen.getByLabelText('Phone number'), '90123456');
  await fireEvent.press(button('Send code'));
  await screen.findByText('Enter the code');
  await fireEvent.press(button('Change number'));
  expect(await screen.findByText('Your phone number')).toBeOnTheScreen();
  expect(button('SMS')).toBeSelected();
  expect(fake.calls).toEqual([['sendCode', 'sms', '+22890123456']]);
});

test('phone: another country from the picker', async () => {
  const fake = await renderApp();
  await fireEvent.press(await screen.findByRole('button', { name: 'Continue with phone' }));
  await fireEvent.press(button(/Country, Togo/));
  await fireEvent.press(await screen.findByRole('button', { name: /Ghana/ }));
  expect(button(/Country, Ghana/)).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText('Phone number'), '24 123 4567');
  await fireEvent.press(button('Send code'));
  await screen.findByText('Enter the code');
  expect(fake.calls).toEqual([['sendCode', 'whatsapp', '+233241234567']]);
});

test('phone: a number that is too short cannot be sent', async () => {
  const fake = await renderApp();
  await fireEvent.press(await screen.findByRole('button', { name: 'Continue with phone' }));
  await fireEvent.changeText(screen.getByLabelText('Phone number'), '90 12 34');
  expect(button('Send code')).toBeDisabled();
  await fireEvent.press(button('Send code'));
  expect(fake.calls).toEqual([]);
});

test('send code is not sent twice', async () => {
  const fake = await renderApp();
  const pending = deferred();
  const send = fake.backend.sendCode;
  fake.backend.sendCode = (...args) => send(...args).then(() => pending.promise);

  await fireEvent.press(await screen.findByRole('button', { name: 'Continue with e-mail' }));
  await fireEvent.changeText(screen.getByLabelText('E-mail address'), ' A@B.co ');
  await fireEvent.press(button('Send code'));
  await fireEvent.press(button('Send code'));
  expect(button('Send code')).toBeDisabled();
  expect(fake.calls).toEqual([['sendCode', 'email', 'a@b.co']]);

  await act(async () => pending.resolve());
  expect(await screen.findByText('Enter the code')).toBeOnTheScreen();
  expect(screen.getByText('a•••@b.co')).toBeOnTheScreen();
});

test('send errors show inline', async () => {
  const fake = await renderApp();
  fake.backend.sendCode = async () => {
    throw new AuthError('too_many_requests');
  };
  await fireEvent.press(await screen.findByRole('button', { name: 'Continue with e-mail' }));
  await fireEvent.changeText(screen.getByLabelText('E-mail address'), 'a@b.co');
  await fireEvent.press(button('Send code'));
  expect(await screen.findByText('Too many tries. Wait a few minutes, then try again.')).toBeOnTheScreen();

  fake.backend.sendCode = async () => {
    throw new AuthError('network');
  };
  await fireEvent.press(button('Send code'));
  expect(await screen.findByText('No connection. Check your internet, then try again.')).toBeOnTheScreen();
  expect(screen.queryByText('Enter the code')).not.toBeOnTheScreen();
});

test('pasting a code verifies once', async () => {
  const fake = await openEmailCode(await renderApp());
  const pending = deferred<AuthUser>();
  fake.backend.verifyCode = async (...args) => {
    fake.calls.push(['verifyCode', ...args]);
    return pending.promise;
  };

  await fireEvent.changeText(codeField(), '123 456');
  // Autofill can deliver the same code a second time.
  await fireEvent.changeText(codeField(), '123456');
  await fireEvent.press(button('Verify'));
  expect(fake.calls.filter(([name]) => name === 'verifyCode')).toEqual([['verifyCode', 'email', 'a@b.co', '123456']]);
  expect(codeField()).toHaveDisplayValue('123456');
  expect(button('Verify')).toBeBusy();

  await act(async () => pending.resolve(phoneUser));
  expect(await screen.findByText('What should we call you?')).toBeOnTheScreen();
});

test('invalid code shows the message and clears the boxes', async () => {
  await openEmailCode(await renderApp());
  await fireEvent.changeText(codeField(), '999999');
  expect(await screen.findByText('Wrong or expired code')).toBeOnTheScreen();
  expect(codeField()).toHaveDisplayValue('');
  expect(screen.getByText('Enter the code')).toBeOnTheScreen();
  // Typing again clears the message.
  await fireEvent.changeText(codeField(), '1');
  expect(screen.queryByText('Wrong or expired code')).not.toBeOnTheScreen();
});

test('a network error keeps the code so Verify can retry', async () => {
  const fake = await openEmailCode(await renderApp());
  const verify = fake.backend.verifyCode;
  fake.backend.verifyCode = async () => {
    throw new AuthError('network');
  };
  await fireEvent.changeText(codeField(), CODE);
  expect(await screen.findByText('No connection. Check your internet, then try again.')).toBeOnTheScreen();
  expect(codeField()).toHaveDisplayValue(CODE);
  fake.backend.verifyCode = verify;
  await fireEvent.press(button('Verify'));
  expect(await screen.findByText('What should we call you?')).toBeOnTheScreen();
});

test('code input is one field for autofill and screen readers', async () => {
  await openEmailCode(await renderApp());
  const field = codeField();
  expect(field).toHaveProp('textContentType', 'oneTimeCode');
  expect(field).toHaveProp('autoComplete', 'sms-otp');
  expect(field).toHaveProp('keyboardType', 'number-pad');
  await fireEvent.changeText(field, 'a1b2');
  expect(field).toHaveDisplayValue('12');
});

test('resend is offered after a 30 s countdown', async () => {
  const fake = await openEmailCode(await renderApp());
  expect(screen.getByText('Resend the code in 30 s')).toBeOnTheScreen();
  await act(() => jest.advanceTimersByTimeAsync(10_000));
  expect(screen.getByText('Resend the code in 20 s')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Resend the code' })).not.toBeOnTheScreen();
  await act(() => jest.advanceTimersByTimeAsync(20_000));
  await fireEvent.press(button('Resend the code'));
  expect(await screen.findByText('A new code is on its way.')).toBeOnTheScreen();
  expect(screen.getByText('Resend the code in 30 s')).toBeOnTheScreen();
  expect(fake.calls).toEqual([
    ['sendCode', 'email', 'a@b.co'],
    ['sendCode', 'email', 'a@b.co'],
  ]);
});

test('change e-mail goes back with the address kept', async () => {
  await openEmailCode(await renderApp());
  await fireEvent.press(button('Change e-mail'));
  expect(await screen.findByText('Your e-mail')).toBeOnTheScreen();
  expect(screen.getByLabelText('E-mail address')).toHaveDisplayValue('a@b.co');
});

test('signing out returns to Welcome', async () => {
  const fake = await renderApp({ user: { ...phoneUser, name: 'Ama' } });
  await screen.findByText('Home screen');
  await act(async () => fake.emit(null));
  expect(await screen.findByText('Welcome to TogoPulse')).toBeOnTheScreen();
  expect(screen.queryByText('Home screen')).not.toBeOnTheScreen();
});

test('French texts', async () => {
  const fake = fakeBackend();
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <I18nProvider initialLang="fr">
        <AuthProvider backend={fake.backend} methods={['google', 'phone', 'email']}>
          <RootNavigator />
        </AuthProvider>
      </I18nProvider>
    </SafeAreaProvider>,
  );
  expect(await screen.findByRole('button', { name: 'Continuer avec Google' })).toBeOnTheScreen();
  expect(button('Continuer par e-mail')).toBeOnTheScreen();
});

test('methods keep their order, with the Apple system button on iOS', async () => {
  const fake = await renderApp({ methods: ['google', 'apple', 'phone', 'email'] });
  const apple = jest.fn(async () => null);
  fake.backend.signInWithApple = apple;
  await screen.findByRole('button', { name: 'Continue with Google' });
  const tree = JSON.stringify(screen.toJSON());
  const at = (needle: string) => tree.indexOf(needle);
  // App Store rule: Apple's system button, not an app-drawn one.
  expect(at('ViewManagerAdapter_ExpoAppleAuthentication')).toBeGreaterThan(at('Continue with Google'));
  expect(at('Continue with phone')).toBeGreaterThan(at('ViewManagerAdapter_ExpoAppleAuthentication'));
  expect(at('Continue with e-mail')).toBeGreaterThan(at('Continue with phone'));

  const [appleButton] = screen.container.queryAll((n) => n.type === 'ViewManagerAdapter_ExpoAppleAuthentication');
  await fireEvent(appleButton, 'buttonPress');
  expect(apple).toHaveBeenCalledTimes(1);
  // Cancelled: still on Welcome, no error.
  expect(screen.getByText('Welcome to TogoPulse')).toBeOnTheScreen();
  expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
});

/** The whole app below auth, as in App.tsx, with an empty account behind it. */
async function renderWithData(fake: ReturnType<typeof fakeBackend>) {
  const remote: Remote = {
    fetchAccount: async () => ({ favorites: [], reviews: [], settings: DEFAULT_SETTINGS, profile: { name: '', since: '' }, lang: 'device' }),
    pushAccount: async () => {},
  };
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <I18nProvider initialLang="en">
        <AuthProvider backend={fake.backend} methods={['email']}>
          <SettingsProvider>
            <FavoritesProvider>
              <ReviewsProvider>
                <SyncProvider remote={remote}>
                  <RootNavigator />
                </SyncProvider>
              </ReviewsProvider>
            </FavoritesProvider>
          </SettingsProvider>
        </AuthProvider>
      </I18nProvider>
    </SafeAreaProvider>,
  );
  await act(async () => {
    for (let i = 0; i < 20; i++) await jest.advanceTimersByTimeAsync(0);
  });
}

test('the first name given before the account is carried into it', async () => {
  await AsyncStorage.clear();
  await AsyncStorage.setItem(KEYS.profile, JSON.stringify({ name: 'Afi', since: '2025-03-01' }));
  const fake = fakeBackend(phoneUser);
  await renderWithData(fake);
  expect(await screen.findByText('Home screen')).toBeOnTheScreen();
  expect(fake.calls).toEqual([['setName', 'Afi']]);
});

test('a carried first name that could not be saved is filled in on the Name screen', async () => {
  await AsyncStorage.clear();
  await AsyncStorage.setItem(KEYS.profile, JSON.stringify({ name: 'Afi', since: '2025-03-01' }));
  const fake = fakeBackend(phoneUser);
  const setName = fake.backend.setName;
  let fail = true;
  fake.backend.setName = async (name) => {
    if (fail) throw new AuthError('network');
    await setName(name);
  };
  await renderWithData(fake);
  expect(await screen.findByText('What should we call you?')).toBeOnTheScreen();
  expect(screen.getByLabelText('First name')).toHaveDisplayValue('Afi');
  fail = false;
  await fireEvent.press(button('Continue'));
  expect(await screen.findByText('Home screen')).toBeOnTheScreen();
  expect(fake.calls).toEqual([['setName', 'Afi']]);
});
