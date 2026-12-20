import type { ViewStyle } from 'react-native';

// boxShadow is supported natively on the New Architecture (RN 0.76+) and on web,
// so one declaration covers iOS, Android and the web preview.
export const shadows = {
  card: { boxShadow: '0px 8px 24px rgba(8, 43, 34, 0.08)' },
  float: { boxShadow: '0px 14px 32px rgba(8, 43, 34, 0.18)' },
  tabBar: { boxShadow: '0px 16px 36px rgba(8, 43, 34, 0.35)' },
} satisfies Record<string, ViewStyle>;
