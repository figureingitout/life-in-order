import { Platform } from 'react-native';

// Photos straight from the camera are very large. Make the long side at most 1600 pixels and save
// as JPEG at 70% before uploading, so they upload quicker and the AI reads them faster.
// If anything goes wrong, the original photo is used.
const MAX = 1600;

export const shrinkPhoto = async asset => {
  const a = typeof asset === 'string' ? { uri: asset } : asset || {};
  if (!a.uri || Platform.OS === 'web') return a;
  try {
    const { ImageManipulator, SaveFormat } = require('expo-image-manipulator');
    const w = a.width || 0;
    const h = a.height || 0;
    const ctx = ImageManipulator.manipulate(a.uri);
    if (w && h && Math.max(w, h) > MAX) ctx.resize(w >= h ? { width: MAX } : { height: MAX });
    const img = await ctx.renderAsync();
    const out = await img.saveAsync({ compress: 0.7, format: SaveFormat.JPEG });
    return { ...a, uri: out.uri, width: out.width, height: out.height };
  } catch (e) {
    return a;
  }
};
