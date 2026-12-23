import AsyncStorage from '@react-native-async-storage/async-storage';
import { track, flushTrack } from './track';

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

// How long to wait for an answer before giving up, in milliseconds. Reading a photo takes longest.
const LIMIT = { 'read-photo': 90000, 'ai-ask': 50000 };
const sleep = ms => new Promise(r => setTimeout(r, ms));

// One try. Always comes back, with the answer in data, or data.error and data.detail saying what went wrong.
// retry: worth one more try (no connection, took too long, the server was busy, or the sign-in ran out).
const once = async (supabase, name, opts) => {
  const ms = LIMIT[name] || 40000;
  let timer = null;
  const late = new Promise(r => { timer = setTimeout(() => r({ late: true }), ms + 5000); });
  let r;
  try {
    r = await Promise.race([supabase.functions.invoke(name, { ...opts, timeout: ms }), late]);
  } catch (e) {
    r = { error: e };
  }
  clearTimeout(timer);
  if (r.late) return { data: { error: 'The AI took too long.', detail: 'Check your connection and try again.' }, code: 'timeout', retry: true };
  if (!r.error) {
    const d = r.data;
    if (d && d.error) return { data: d, code: 'server_error' };
    return { data: d, code: 'ok', ok: true };
  }
  const e = r.error;
  const res = e.context && typeof e.context.status === 'number' ? e.context : null;
  if (res) {
    let j = null;
    try { j = await res.json(); } catch (x) {}
    const st = res.status;
    const data = j && j.error ? { ...j } : { error: 'The AI could not answer right now.', detail: 'Error ' + st + '. Try again.' };
    data.status = st;
    return { data, code: 'http_' + st, retry: st === 401 || st >= 500, auth: st === 401 };
  }
  const msg = String((e && (e.message || e.name)) || e);
  const timedOut = /abort|timeout|timed out/i.test(msg + ' ' + String(e && e.cause));
  return {
    data: timedOut
      ? { error: 'The AI took too long.', detail: 'Check your connection and try again.' }
      : { error: 'Could not reach the AI.', detail: 'Check your connection and try again.' },
    code: timedOut ? 'timeout' : 'network',
    retry: true,
  };
};

// Every request to the AI goes through here. It never throws and never waits forever.
// A failed try is tried once more. Each call is counted (which function, how long, ok or the error code),
// never what was asked.
export const callAI = async (supabase, name, opts) => {
  if (choice !== 'yes') return { data: { error: AI_OFF, aiOff: true }, error: null };
  const mode = opts && opts.body && opts.body.mode;
  const fn = name + (mode ? ':' + mode : '');
  const t0 = Date.now();
  let r = await once(supabase, name, opts);
  let tries = 1;
  if (!r.ok && r.retry) {
    if (r.auth) {
      try { await supabase.auth.refreshSession(); } catch (e) {}
    } else await sleep(700);
    r = await once(supabase, name, opts);
    tries = 2;
  }
  track('ai_call', { fn, ms: Date.now() - t0, ok: !!r.ok, code: r.code, tries });
  if (!r.ok) flushTrack();
  return { data: r.data, error: null };
};

// The words to show when a call did not work.
export const aiMessage = (data, fallback) =>
  data && data.error ? data.error + (data.detail && !data.aiOff ? ' ' + data.detail : '') : fallback || 'The AI could not answer right now.';
