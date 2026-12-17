import { Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';

// Turns a job's punch items into a clean PDF report and opens the share sheet (Messages, Mail, AirDrop, Files).

const esc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const stepsOf = it => String(it.ai_steps || '').split('\n').map(x => x.trim()).filter(Boolean);
const MAX_PHOTOS = 40;
const MAX_BYTES = 4 * 1024 * 1024;

export const STATUS_LABEL = { open: 'Open', in_progress: 'In progress', done: 'Done', verified: 'Verified' };
const STATUS_INK = { open: '#9a6700', in_progress: '#0a5bb5', done: '#1a7f37', verified: '#6b3fb3' };
const PRI_LABEL = { low: 'Low', medium: 'Medium', high: 'High' };
export const statusKey = v => (STATUS_LABEL[v] ? v : 'open');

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

// job: { name, address, client } or null. sub: a line under the title, such as "For Mike".
export const reportHtml = (items, { title, sub, job, dayLabel, photos, nums }) => {
  const when = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  const counts = { open: 0, in_progress: 0, done: 0, verified: 0 };
  items.forEach(it => { counts[statusKey(it.status)] += 1; });
  const groups = {};
  items.forEach(it => {
    const k = (it.location || '').trim() || 'No location';
    (groups[k] = groups[k] || []).push(it);
  });
  const keys = Object.keys(groups).sort((a, b) => (a === 'No location') - (b === 'No location') || a.localeCompare(b));
  const block = it => {
    const st = statusKey(it.status);
    const meta = [it.assignee ? 'For <b>' + esc(it.assignee) + '</b>' : '', it.priority ? '<b>' + esc(PRI_LABEL[it.priority] || it.priority) + '</b> priority' : '', it.due_date ? 'Due <b>' + esc(dayLabel(it.due_date)) + '</b>' : ''].filter(Boolean).join(' &middot; ');
    const steps = stepsOf(it);
    const pics = (it.photo_paths || []).map(p => photos[p]).filter(Boolean);
    const n = nums && nums[it.id] ? '<span class="num">#' + nums[it.id] + '</span>' : '';
    return '<section>' +
      '<div class="top"><h3>' + n + esc(it.title || 'Punch item') + '</h3><span class="st" style="color:' + STATUS_INK[st] + ';border-color:' + STATUS_INK[st] + '">' + STATUS_LABEL[st] + '</span></div>' +
      (meta ? '<p class="meta">' + meta + '</p>' : '') +
      (it.details ? '<p class="details">' + esc(it.details).replace(/\n/g, '<br>') + '</p>' : '') +
      (steps.length ? '<h4>Steps</h4><ol>' + steps.map(x => '<li><span class="box"></span><span>' + esc(x) + '</span></li>').join('') + '</ol>' : '') +
      (pics.length ? '<div class="pics">' + pics.map(d => '<img src="' + d + '">').join('') + '</div>' : '') +
      '</section>';
  };
  const cover = [job && job.address ? esc(job.address) : '', job && job.client ? 'Client: ' + esc(job.client) : '', esc(when)].filter(Boolean).join('<br>');
  const tiles = ['open', 'in_progress', 'done', 'verified'].map(k => '<div class="tile"><b style="color:' + STATUS_INK[k] + '">' + counts[k] + '</b><span>' + STATUS_LABEL[k] + '</span></div>').join('') +
    '<div class="tile"><b>' + items.length + '</b><span>Total</span></div>';
  return '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>' +
    '@page{margin:40px 44px}body{font-family:-apple-system,"Helvetica Neue",Helvetica,Arial,sans-serif;color:#1d1d1f;margin:0;font-size:13px;line-height:1.45}' +
    'header{border-bottom:2px solid #1d1d1f;padding-bottom:12px;margin-bottom:14px}.kind{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#6e6e73;margin:0 0 4px}h1{font-size:26px;margin:0}.sub{font-size:15px;margin:4px 0 0;font-weight:600}header p.cover{margin:6px 0 0;color:#424245}' +
    '.tiles{display:flex;gap:8px;margin:0 0 18px}.tile{flex:1;border:1px solid #d2d2d7;border-radius:8px;padding:8px 10px}.tile b{display:block;font-size:20px}.tile span{color:#6e6e73;font-size:11px}' +
    'h2{font-size:15px;margin:18px 0 0;padding:6px 10px;background:#f2f2f4;border-radius:6px}h2 small{color:#6e6e73;font-weight:400}' +
    'section{padding:12px 0 14px;border-bottom:1px solid #d2d2d7;page-break-inside:avoid}' +
    '.top{display:flex;align-items:flex-start;gap:10px}h3{font-size:16px;margin:0 0 4px;flex:1}.num{color:#6e6e73;font-weight:400;margin-right:6px}' +
    '.st{flex:none;font-size:11px;font-weight:700;border:1.5px solid;border-radius:20px;padding:2px 9px}' +
    'h4{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#6e6e73;margin:10px 0 6px}' +
    '.meta{margin:0 0 6px;color:#424245}.details{margin:0}' +
    'ol{list-style:none;padding:0;margin:0;counter-reset:s}ol li{counter-increment:s;display:flex;align-items:flex-start;gap:8px;margin:0 0 6px}' +
    'ol li:before{content:counter(s) ".";width:18px;color:#6e6e73;flex:none}.box{flex:none;width:13px;height:13px;border:1.5px solid #6e6e73;border-radius:3px;margin-top:2px}' +
    '.pics{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.pics img{max-width:48%;max-height:260px;border-radius:6px;object-fit:cover}' +
    '.sign{display:flex;gap:30px;margin-top:40px;page-break-inside:avoid}.sign div{flex:1;border-top:1px solid #1d1d1f;padding-top:4px;color:#6e6e73;font-size:11px}' +
    '</style></head><body><header><p class="kind">Punch list report</p><h1>' + esc(title) + '</h1>' + (sub ? '<p class="sub">' + esc(sub) + '</p>' : '') + '<p class="cover">' + cover + '</p></header>' +
    '<div class="tiles">' + tiles + '</div>' +
    keys.map(k => '<h2>' + esc(k) + ' <small>&middot; ' + groups[k].length + (groups[k].length === 1 ? ' item' : ' items') + '</small></h2>' + groups[k].map(block).join('')).join('') +
    '<div class="sign"><div>Signed</div><div>Name</div><div>Date</div></div>' +
    '</body></html>';
};

// -> '' when shared, or a message to show.
export const shareReport = async ({ supabase, items, title, sub, job, fileName, dayLabel, nums }) => {
  if (!items.length) return 'Nothing to share yet.';
  try {
    const photos = await loadPhotos(supabase, items);
    const html = reportHtml(items, { title, sub, job, dayLabel, photos, nums });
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
      const safe = String(fileName).replace(/[\\/:*?"<>|]/g, '').trim().slice(0, 80) || 'Punch list';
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
