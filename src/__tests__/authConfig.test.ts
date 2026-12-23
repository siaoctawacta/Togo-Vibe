import { afterEach, expect, test } from '@jest/globals';
import { authMethods, phoneChannels, shouldUseDevBackend } from '../auth/config';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
afterEach(() => {
  if (url === undefined) delete process.env.EXPO_PUBLIC_SUPABASE_URL;
  else process.env.EXPO_PUBLIC_SUPABASE_URL = url;
});

test('authMethods filters and orders', () => {
  expect(authMethods('google,apple,phone,email', 'android')).toEqual(['google', 'phone', 'email']);
  expect(authMethods('email, apple, email, fax', 'ios')).toEqual(['email', 'apple']);
  expect(authMethods(undefined, 'ios')).toEqual(['email']);
  expect(authMethods('', 'web')).toEqual(['email']);
});

test('authMethods ignores case', () => {
  expect(authMethods('Google, PHONE,eMail', 'android')).toEqual(['google', 'phone', 'email']);
  expect(authMethods('APPLE', 'ios')).toEqual(['apple']);
});

test('authMethods never leaves a mandatory sign-in without a button', () => {
  expect(authMethods('apple', 'android')).toEqual(['email']);
  expect(authMethods('fax', 'ios')).toEqual(['email']);
  expect(authMethods(' , ', 'web')).toEqual(['email']);
});

test('sms and whatsapp each turn on the phone button, once, where first listed', () => {
  expect(authMethods('sms,email', 'android')).toEqual(['phone', 'email']);
  expect(authMethods('email,WhatsApp', 'ios')).toEqual(['email', 'phone']);
  expect(authMethods('google, sms, whatsapp, phone, email', 'web')).toEqual(['google', 'phone', 'email']);
});

test('phoneChannels lists the configured channels, WhatsApp first', () => {
  expect(phoneChannels('sms,email')).toEqual(['sms']);
  expect(phoneChannels('WHATSAPP')).toEqual(['whatsapp']);
  expect(phoneChannels('sms, whatsapp')).toEqual(['whatsapp', 'sms']);
  expect(phoneChannels('phone')).toEqual(['whatsapp', 'sms']);
  expect(phoneChannels('Phone,sms')).toEqual(['whatsapp', 'sms']);
  expect(phoneChannels('email,google')).toEqual([]);
  expect(phoneChannels(undefined)).toEqual([]);
});

test('dev backend is used only while no Supabase URL is set', () => {
  delete process.env.EXPO_PUBLIC_SUPABASE_URL;
  expect(shouldUseDevBackend()).toBe(true);
  process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
  expect(shouldUseDevBackend()).toBe(false);
});
