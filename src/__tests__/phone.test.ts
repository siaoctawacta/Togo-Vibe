import { expect, test } from '@jest/globals';
import { COUNTRIES, formatPhone, toE164 } from '../auth/phone';

test('toE164 normalises Togo numbers', () => {
  for (const v of ['90 12 34 56', '90123456', '+228 90123456', '0022890123456', '90-12-34-56'])
    expect(toE164('228', v)).toBe('+22890123456');
  expect(toE164('228', '9012345')).toBeNull();
  expect(toE164('228', '901234567')).toBeNull();
  expect(toE164('33', '06 12 34 56 78')).toBe('+33612345678');
  expect(formatPhone('+22890123456')).toBe('+228 90 12 34 56');
});

test('toE164 accepts dots and one leading zero', () => {
  expect(toE164('228', '90.12.34.56')).toBe('+22890123456');
  expect(toE164('228', '090123456')).toBe('+22890123456');
});

test('toE164 rejects other prefixes, letters and bad lengths', () => {
  expect(toE164('228', '+33612345678')).toBeNull();
  expect(toE164('233', '0044 7911 123456')).toBeNull();
  expect(toE164('228', '9012345a')).toBeNull();
  expect(toE164('228', '')).toBeNull();
  expect(toE164('33', '12345')).toBeNull();
  expect(toE164('33', '1234567890123')).toBeNull();
});

test('formatPhone splits off the dial code of other countries', () => {
  expect(formatPhone('+33612345678')).toBe('+33 612345678');
  expect(formatPhone('+233241234567')).toBe('+233 241234567');
  expect(formatPhone('+35212345678')).toBe('+35212345678');
});

test('country list starts with Togo', () => {
  expect(COUNTRIES.map((c) => c.iso)).toEqual(
    ['TG', 'GH', 'BJ', 'BF', 'CI', 'NG', 'FR', 'BE', 'US', 'GB', 'DE', 'CA'],
  );
});

test('toE164 keeps the leading zero where it is part of the number', () => {
  for (const v of ['07 12 34 56 78', '+225 07 12 34 56 78', '002250712345678'])
    expect(toE164('225', v)).toBe('+2250712345678');
  expect(toE164('229', '01 90 12 34 56')).toBe('+2290190123456');
  expect(toE164('229', '+229 0190123456')).toBe('+2290190123456');
  expect(toE164('229', '190123456')).toBeNull();
  expect(toE164('225', '712345678')).toBeNull();
  expect(toE164('225', '07123456789')).toBeNull();
});
