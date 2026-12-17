import { Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';

// Turns Team work items into a clean PDF and opens the share sheet (Messages, Mail, AirDrop, Files).

const esc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const stepsOf = it => String(it.ai_steps || '').split('\n').map(x => x.trim()).filter(Boolean);
const MAX_PHOTOS = 24;
const MAX_BYTES = 4 * 1024 * 1024;

const toDataUrl = async url => {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    if (blob.size > MAX_BYTES) return null;
    return await new Promise(ok => {
      const r = new global.FileReader();
      r.onload = () => ok(String(r.result || '') || null);
      r.onerror = () => ok(null);
      r.readAsDataURL(blob);
    });
  } catch (e) {
    return null;
  }
};

// Photos as data, so the PDF works anywhere without links. path -> data URL
const loadPhotos = async (supabase, items) => {
  const paths = [];
  items.forEach(it => (it.photo_paths || []).forEach(p => { if (paths.length < MAX_PHOTOS && paths.indexOf(p) < 0) paths.push(p); }));
  if (!paths.length) return {};
  const r = await supabase.storage.from('photos').createSignedUrls(paths, 600);
  if (r.error || !r.data) return {};
  const out = {};
  await Promise.all(r.data.map(async x => {
    if (!x.signedUrl) return;
    const d = await toDataUrl(x.signedUrl);
    if (d) out[x.path] = d;
  }));
  return out;
};

export const teamHtml = (items, { title, dayLabel, photos }) => {
  const when = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  const block = it => {
    const meta = [it.assignee ? 'For <b>' + esc(it.assignee) + '</b>' : '', it.due_date ? 'Due <b>' + esc(dayLabel(it.due_date)) + '</b>' : '', it.status === 'done' ? '<span class="done">Done</span>' : ''].filter(Boolean).join(' &middot; ');
    const steps = stepsOf(it);
    const pics = (it.photo_paths || []).map(p => photos[p]).filter(Boolean);
    return '<section>' +
      '<h2>' + esc(it.title || 'Team item') + '</h2>' +
      (meta ? '<p class="meta">' + meta + '</p>' : '') +
      (it.details ? '<p class="details">' + esc(it.details).replace(/\n/g, '<br>') + '</p>' : '') +
      (steps.length ? '<h3>Steps</h3><ol>' + steps.map(x => '<li><span class="box"></span><span>' + esc(x) + '</span></li>').join('') + '</ol>' : '') +
      (pics.length ? '<div class="pics">' + pics.map(d => '<img src="' + d + '">').join('') + '</div>' : '') +
      '</section>';
  };
  return '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>' +
    '@page{margin:40px 44px}body{font-family:-apple-system,"Helvetica Neue",Helvetica,Arial,sans-serif;color:#1d1d1f;margin:0;font-size:13px;line-height:1.45}' +
    'header{border-bottom:2px solid #1d1d1f;padding-bottom:10px;margin-bottom:18px}h1{font-size:26px;margin:0}header p{margin:4px 0 0;color:#6e6e73}' +
    'section{padding:14px 0 16px;border-bottom:1px solid #d2d2d7;page-break-inside:avoid}section:last-child{border-bottom:0}' +
    'h2{font-size:18px;margin:0 0 4px}h3{font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:#6e6e73;margin:12px 0 6px}' +
    '.meta{margin:0 0 8px;color:#424245}.done{color:#1a7f37;font-weight:700}.details{margin:0}' +
    'ol{list-style:none;padding:0;margin:0;counter-reset:s}ol li{counter-increment:s;display:flex;align-items:flex-start;gap:8px;margin:0 0 6px}' +
    'ol li:before{content:counter(s) ".";width:18px;color:#6e6e73;flex:none}.box{flex:none;width:13px;height:13px;border:1.5px solid #6e6e73;border-radius:3px;margin-top:2px}' +
    '.pics{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.pics img{max-width:48%;max-height:260px;border-radius:6px;object-fit:cover}' +
    '</style></head><body><header><h1>' + esc(title) + '</h1><p>' + esc(when) + (items.length > 1 ? ' &middot; ' + items.length + ' items' : '') + '</p></header>' +
    items.map(block).join('') + '</body></html>';
};

// -> '' when shared, or a message to show.
export const shareTeamPdf = async ({ supabase, items, title, fileName, dayLabel }) => {
  if (!items.length) return 'Nothing to share yet.';
  try {
    const photos = await loadPhotos(supabase, items);
    const html = teamHtml(items, { title, dayLabel, photos });
    if (Platform.OS === 'web') {
      // On a computer: open the page and print it (Save as PDF).
      const w = window.open('', '_blank');
      if (!w) return 'Allow pop-ups to make the PDF.';
      w.document.write(html);
      w.document.close();
      setTimeout(() => w.print(), 400);
      return '';
    }
    const { uri } = await Print.printToFileAsync({ html });
    let out = uri;
    try {
      const safe = String(fileName).replace(/[\\/:*?"<>|]/g, '').trim().slice(0, 80) || 'Team list';
      const dest = new File(Paths.cache, safe + '.pdf');
      if (dest.exists) dest.delete();
      await new File(uri).move(dest);
      out = dest.uri;
    } catch (e) {
      // Keep the printed file's own name.
    }
    if (!(await Sharing.isAvailableAsync())) return 'Sharing is not available on this device.';
    await Sharing.shareAsync(out, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: title });
    return '';
  } catch (e) {
    return 'Could not make the PDF: ' + String((e && e.message) || e);
  }
};
