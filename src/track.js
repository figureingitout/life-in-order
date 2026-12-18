import { AppState } from 'react-native';

// App usage counts for the admin report: which screens and features are used, and errors.
// Only names and small labels are sent, never what you write (no titles, notes or transcripts).
// If the database table is not there yet, it quietly stops.

// Every feature the app counts, with a friendly name. The admin report lists the ones not used.
export const FEATURES = {
  task_add: 'Add a task',
  task_complete: 'Check off a task',
  appt_add: 'Add an appointment',
  note_add: 'New note',
  ai_bar_send: 'Use the bar at the bottom',
  ask: 'Ask the AI a question',
  search: 'Search',
  month_open: 'Open the month view',
  matrix_drag: 'Drag a task to a box',
  page_swipe: 'Swipe between pages',
  record_start: 'Start a recording',
  record_stop: 'Stop a recording',
  recording_upload: 'Upload audio',
  transcript_import: 'Import a call transcript',
  recording_play: 'Play a whole recording',
  recording_play_line: 'Play one transcript line',
  lost_recordings: 'Find lost recordings',
  photo_add: 'Add a photo',
  photo_markup: 'Mark up a photo',
  team_item_add: 'Add a Team item',
  team_make_clear: 'Team: Make it clear',
  team_share: 'Team: Share',
  team_share_pdf: 'Team: Share PDF',
  reminder_add: 'New reminder',
  alarm_set: 'Set an alarm',
  undo_used: 'Undo a delete',
  restore_used: 'Restore from Recently deleted',
  settings_change: 'Change a setting',
  report_advanced: 'Open the Advanced report',
};

const MAX_QUEUE = 500;
let client = null;
let version = '';
let off = false;
let queue = [];
let screen = '';
let timer = null;
let sending = false;

const clean = props => {
  if (!props || typeof props !== 'object') return null;
  const out = {};
  Object.keys(props).slice(0, 8).forEach(k => {
    const v = props[k];
    if (typeof v === 'number' || typeof v === 'boolean') out[k] = v;
    else if (typeof v === 'string') out[k] = v.slice(0, 60);
  });
  return Object.keys(out).length ? out : null;
};

export const flushTrack = async () => {
  if (off || sending || !client || queue.length === 0) return;
  sending = true;
  const batch = queue.slice(0, 100);
  try {
    const r = await client.from('life_app_events').insert(batch);
    if (!r.error) queue = queue.slice(batch.length);
    else if (/life_app_events|does not exist|schema cache|42P01|PGRST20[45]/i.test(String(r.error.message || r.error.code || ''))) {
      off = true;
      queue = [];
    } else if (/row-level security|permission|JWT|401|403/i.test(String(r.error.message || r.error.code || ''))) {
      queue = queue.slice(batch.length);
    }
  } catch (e) {
    // Offline: keep them for the next try.
  }
  sending = false;
};

export const track = (name, props) => {
  if (off || !name) return;
  queue.push({ name: String(name).slice(0, 60), screen: screen || null, props: clean(props), app_version: version || null, at: new Date().toISOString() });
  if (queue.length > MAX_QUEUE) queue = queue.slice(queue.length - MAX_QUEUE);
};

export const trackScreen = name => {
  if (!name || name === screen) return;
  screen = String(name).slice(0, 40);
  track('screen_view', { screen });
};

// Which step of taking and saving a photo the app reached (no photo content). Sent right away,
// so it is still counted if the phone closes the app.
export const photoStep = step => {
  track('photo_step', { step });
  flushTrack();
};

export const trackError = message => {
  const m = String(message || '').replace(/\s+/g, ' ').trim().slice(0, 200);
  if (m) track('error', { message: m });
};

export const initTrack = (supabase, appVersion) => {
  client = supabase;
  version = appVersion;
  if (timer) return;
  timer = setInterval(flushTrack, 30000);
  AppState.addEventListener('change', st => {
    if (st !== 'active') flushTrack();
  });
  const EU = global.ErrorUtils;
  if (EU && EU.getGlobalHandler) {
    const prev = EU.getGlobalHandler();
    EU.setGlobalHandler((e, fatal) => {
      trackError((fatal ? 'Crash: ' : '') + ((e && e.message) || e));
      flushTrack();
      if (prev) prev(e, fatal);
    });
  }
};
