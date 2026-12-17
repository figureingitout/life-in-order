// Turns a call transcript from Zoom, Teams or Google Meet (.vtt, .srt or .txt) into the app's
// transcript format: "[mm:ss] Name: text" blocks with a blank line between them.

const TIME = '(\\d{1,2}:\\d{2}(?::\\d{2})?)(?:[.,]\\d{1,3})?';
const CUE = new RegExp('^' + TIME + '\\s*-->\\s*' + TIME);
const ONLY_TIME = new RegExp('^\\(?\\[?' + TIME + '\\]?\\)?$');
const TIME_NAME = new RegExp('^\\[?' + TIME + '\\]?\\s+(.{1,40}?):\\s*(.*)$');
const NAME_TIME = new RegExp('^([^:\\[\\]]{1,40}?)\\s+\\(?\\[?' + TIME + '\\]?\\)?$');
const NAME_TEXT = /^([^:]{1,40}?):\s+(.+)$/;

const secs = t => {
  const p = String(t).split(':').map(Number);
  return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1];
};
const pad = n => (n < 10 ? '0' : '') + n;
const stamp = s => (s >= 3600 ? Math.floor(s / 3600) + ':' + pad(Math.floor((s % 3600) / 60)) : pad(Math.floor(s / 60))) + ':' + pad(Math.floor(s % 60));
const tidyName = n => String(n || '').replace(/[:\n\r\[\]]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
const stripTags = t => String(t).replace(/<\/?[a-z][^>]*>/gi, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').trim();
// "Name: text" only counts as a speaker when the name looks like a name (not "Note: buy milk at 5").
const looksName = n => /^[A-Za-z\u00c0-\u024f][\w\u00c0-\u024f .'()-]{0,39}$/.test(n) && n.split(/\s+/).length <= 4 && !/^https?$/i.test(n);

export const parseCallTranscript = raw => {
  const lines = String(raw || '').replace(/^\ufeff/, '').replace(/\r\n?/g, '\n').split('\n');
  const turns = [];
  let who = '';
  let at = 0;
  let maxAt = 0;
  const say = (name, text, t) => {
    const body = stripTags(text);
    if (!body) return;
    const n = tidyName(name) || who || 'Speaker 1';
    who = n;
    const time = t == null ? at : t;
    maxAt = Math.max(maxAt, time);
    const last = turns[turns.length - 1];
    if (last && last.who === n) last.text += ' ' + body;
    else turns.push({ who: n, at: time, text: body });
  };
  const isVtt = lines.some(l => CUE.test(l.trim()));
  if (isVtt) {
    let i = 0;
    while (i < lines.length) {
      const m = lines[i].trim().match(CUE);
      if (!m) {
        i++;
        continue;
      }
      at = secs(m[1]);
      maxAt = Math.max(maxAt, secs(m[2]));
      i++;
      const cue = [];
      while (i < lines.length && lines[i].trim() && !CUE.test(lines[i].trim())) cue.push(lines[i++].trim());
      cue.forEach(l => {
        const v = l.match(/^<v(?:\.[^ >]*)?\s+([^>]+)>(.*)$/i);
        if (v) return say(v[1], v[2], at);
        const nt = stripTags(l).match(NAME_TEXT);
        if (nt && looksName(nt[1])) return say(nt[1], nt[2], at);
        say(who, l, at);
      });
    }
  } else {
    lines.forEach(line => {
      const l = line.trim();
      if (!l || /^WEBVTT/i.test(l) || /^\d+$/.test(l)) return;
      let m = l.match(ONLY_TIME);
      if (m) return void (at = secs(m[1]));
      m = l.match(TIME_NAME);
      if (m && looksName(m[2])) return say(m[2], m[3], (at = secs(m[1])));
      m = l.match(NAME_TIME);
      if (m && looksName(m[1])) {
        who = tidyName(m[1]);
        at = secs(m[2]);
        return;
      }
      m = l.match(NAME_TEXT);
      if (m && looksName(m[1])) return say(m[1], m[2]);
      say(who, l);
    });
  }
  const text = turns.map(t => '[' + stamp(t.at) + '] ' + t.who + ': ' + t.text).join('\n\n');
  const names = [];
  turns.forEach(t => {
    if (names.indexOf(t.who) < 0) names.push(t.who);
  });
  return { text, turns: turns.length, names, duration: Math.round(maxAt) };
};
