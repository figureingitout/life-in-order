let H = null;
try {
  H = require('expo-haptics');
} catch (e) {
  H = null;
}

// Small vibrations. Does nothing on a phone or build that does not support them.
const go = fn => {
  if (!H) return;
  try {
    Promise.resolve(fn()).catch(() => {});
  } catch (e) {}
};

export const buzzPick = () => go(() => H.selectionAsync());
export const buzzTap = () => go(() => H.impactAsync(H.ImpactFeedbackStyle.Light));
export const buzzLift = () => go(() => H.impactAsync(H.ImpactFeedbackStyle.Medium));
export const buzzDone = () => go(() => H.notificationAsync(H.NotificationFeedbackType.Success));
