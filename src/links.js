import { Linking } from 'react-native';

export const PRIVACY_URL = 'https://github.com/figureingitout/life-in-order/blob/pc-work/PRIVACY.md';
// The address people can write to for help. The row in Settings stays hidden until this is filled in.
export const SUPPORT_EMAIL = '';

export const openPrivacy = () => Linking.openURL(PRIVACY_URL).catch(() => {});
export const openSupport = () => Linking.openURL('mailto:' + SUPPORT_EMAIL + '?subject=Life%20In%20Order').catch(() => {});
