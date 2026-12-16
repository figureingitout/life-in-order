import { LayoutAnimation, Platform } from 'react-native';

const FADE = { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity };

// Call right before a list changes, so rows slide and fade instead of jumping.
export const easeLists = () => {
  if (Platform.OS !== 'ios') return;
  LayoutAnimation.configureNext({ duration: 220, create: FADE, update: { type: LayoutAnimation.Types.easeInEaseOut }, delete: FADE });
};
