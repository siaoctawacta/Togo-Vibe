import { Linking, Platform } from 'react-native';
import { APP_VERSION } from '../config/app';

export const mailtoUrl = (to: string, subject: string, body = '') =>
  `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

export const openMail = (to: string, subject: string, body = '') => Linking.openURL(mailtoUrl(to, subject, body));

export const openWhatsApp = (number: string, text = '') =>
  Linking.openURL(`https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ''}`);

/** Filled into problem reports so support knows the version and platform. */
export const diagnostics = (template: string, lang: string) =>
  template.replace('{version}', APP_VERSION).replace('{platform}', `${Platform.OS} ${Platform.Version ?? ''}`.trim()).replace('{lang}', lang);
