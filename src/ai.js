import AsyncStorage from '@react-native-async-storage/async-storage';

// Nothing goes to the AI until the person has said yes. The answer is kept on this phone, per account.
const KEY = 'life_in_order_ai_ok_';
export const AI_OFF = 'AI is off. You can turn it on in Settings.';
let choice = 'ask';

export const readAiChoice = async uid => {
  choice = 'ask';
  try {
    const v = await AsyncStorage.getItem(KEY + uid);
    if (v === 'yes' || v === 'no') choice = v;
  } catch (e) {}
  return choice;
};
export const saveAiChoice = (uid, v) => {
  choice = v;
  return AsyncStorage.setItem(KEY + uid, v).catch(() => {});
};
export const forgetAiChoice = () => {
  choice = 'ask';
};

// Every request to the AI goes through here.
export const callAI = (supabase, name, opts) =>
  choice === 'yes' ? supabase.functions.invoke(name, opts) : Promise.resolve({ data: { error: AI_OFF, aiOff: true }, error: null });
