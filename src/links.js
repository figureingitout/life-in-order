import { Linking } from 'react-native';

export const PRIVACY_URL = 'https://figureingitout.github.io/life-in-order/privacy.html';
// The address people can write to for help.
export const SUPPORT_EMAIL = 'builtbycommonsense@gmail.com';

export const openPrivacy = () => Linking.openURL(PRIVACY_URL).catch(() => {});
export const openSupport = () => Linking.openURL('mailto:' + SUPPORT_EMAIL + '?subject=Life%20In%20Order').catch(() => {});
