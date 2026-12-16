import AsyncStorage from '@react-native-async-storage/async-storage';

// Tasks that could not be sent yet. They stay on this phone until they are saved online.
const KEY = 'life_in_order_outbox';
const DRAFT = 'life_in_order_capture_draft';

let chain = Promise.resolve();
const inOrder = job => {
  const p = chain.then(job);
  chain = p.catch(() => {});
  return p;
};

const read = async () => {
  try {
    const list = JSON.parse((await AsyncStorage.getItem(KEY)) || '[]');
    return Array.isArray(list) ? list : [];
  } catch (e) {
    return [];
  }
};

// Supabase gives a code when the database refuses a row. No code means the request never got through.
export const isOffline = error => !!error && !error.code;

export const keepForLater = (uid, row) => inOrder(async () => {
  const list = await read();
  list.push({ uid, row });
  await AsyncStorage.setItem(KEY, JSON.stringify(list));
});

export const waitingCount = uid => inOrder(async () => (await read()).filter(x => x.uid === uid).length);

// Sends waiting tasks, oldest first. Stops at the first connection problem. Returns the saved rows and any refusal.
export const sendWaiting = (uid, insert) => inOrder(async () => {
  const saved = [];
  let refused = '';
  let list = await read();
  for (const item of list.filter(x => x.uid === uid)) {
    const r = await insert(item.row);
    if (r.error && isOffline(r.error)) break;
    if (r.error) {
      refused = r.error.message;
      continue;
    }
    saved.push(r.data);
    list = list.filter(x => x !== item);
    await AsyncStorage.setItem(KEY, JSON.stringify(list));
  }
  return { saved, refused };
});

export const saveDraft = (uid, text, date) => AsyncStorage.setItem(DRAFT, JSON.stringify({ uid, text, date: date || null })).catch(() => {});
export const clearDraft = () => AsyncStorage.removeItem(DRAFT).catch(() => {});
export const readDraft = async uid => {
  try {
    const d = JSON.parse((await AsyncStorage.getItem(DRAFT)) || 'null');
    return d && d.uid === uid && d.text ? d : null;
  } catch (e) {
    return null;
  }
};
