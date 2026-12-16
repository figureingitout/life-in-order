// Patches App.js to v0.0.60. Run: node patch-app.js
const fs = require('fs');
const path = process.argv[2] || 'App.js';
let raw = fs.readFileSync(path, 'utf8');
const crlf = raw.indexOf('\r\n') >= 0;
let src = raw.replace(/\r\n/g, '\n');
if (src.indexOf('v0.0.60') >= 0) { console.log('Already patched.'); process.exit(0); }

function rep(a, b) {
  const n = src.split(a).length - 1;
  if (n !== 1) { console.error('STOP: could not find a piece of App.js exactly once: ' + a.slice(0, 70)); process.exit(1); }
  src = src.replace(a, () => b);
}

rep("import { syncAlerts, endedNoOutcome } from './src/Alerts';\n", "import { syncAlerts, endedNoOutcome } from './src/Alerts';\nimport DatePick from './src/DatePick';\n");
rep("const VERSION = 'v0.0.59';", "const VERSION = 'v0.0.60';");

const d1 = src.indexOf('  const dateOptions = onPick => (');
const d2 = src.indexOf('  const taskCard = (t, showMove) => {');
if (d1 < 0 || d2 < d1) { console.error('STOP: dateOptions not found'); process.exit(1); }
src = src.slice(0, d1) + "  const dateOptions = (onPick, current) => <DatePick onPick={onPick} today={today} current={current} />;\n\n" + src.slice(d2);
rep("dateFor === t.id && dateOptions(str => setDue(t.id, str))", "dateFor === t.id && dateOptions(str => setDue(t.id, str), t.due_date)");

rep("    const due = forcedDate || data.due_date || null;\n    const ins = await supabase\n      .from('life_tasks')",
"    const due = forcedDate || data.due_date || null;\n" +
"    if (data.kind === 'appointment' && due) {\n" +
"      const imp = data.importance === 'critical' || data.importance === 'important' ? data.importance : null;\n" +
"      const evIns = await supabase.from('life_events').insert({\n" +
"        title: data.title || body,\n" +
"        event_date: due,\n" +
"        start_time: data.start_time || null,\n" +
"        duration_min: data.duration_min || 60,\n" +
"        importance: imp,\n" +
"        prep_min: imp && data.prep_min > 0 ? data.prep_min : null,\n" +
"      });\n" +
"      setCapBusy(false);\n" +
"      if (evIns.error) {\n" +
"        setErr(evIns.error.message);\n" +
"        return false;\n" +
"      }\n" +
"      setPlaced(null);\n" +
"      setDropMsg('Added appointment: ' + (data.title || body) + ' - ' + niceDate(due) + (data.start_time ? ' at ' + rangeStr(data.start_time, data.duration_min || 60) : ''));\n" +
"      setTimeout(() => setDropMsg(''), 4500);\n" +
"      await load();\n" +
"      return true;\n" +
"    }\n" +
"    const ins = await supabase\n      .from('life_tasks')");

rep("reload: load, newTick: noteTick,", "reload: load, userId: session.user.id, geminiKey, onChanged: load, newTick: noteTick,");

const a = src.indexOf("          <Pressable key={q.id} ref={r => { tileRefs.current[q.id] = r; }}");
const endTag = "          </Pressable>\n";
const b = src.indexOf(endTag, a) + endTag.length;
if (a < 0 || b < a) { console.error('STOP: matrix box not found'); process.exit(1); }
const tile =
"          <Pressable key={q.id} ref={r => { tileRefs.current[q.id] = r; }} onPress={() => setSel(q.id)} style={[s.tile, { borderTopColor: q.color, minHeight: 0, padding: 8, marginBottom: 8, borderRadius: 12 }, hot && { borderWidth: 2, borderColor: q.color, backgroundColor: q.color + '33' }]}>\n" +
"            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>\n" +
"              <Text style={[s.tileAction, { color: q.color, fontSize: 16 }]}>{q.action}</Text>\n" +
"              <Text style={[s.tileCount, { fontSize: 20, marginVertical: 0 }]}>{open.length}</Text>\n" +
"            </View>\n" +
"            <Text style={[s.tileLabel, { marginTop: 0, fontSize: 11 }]} numberOfLines={1}>{q.label}</Text>\n" +
"            {open.slice(0, 1).map(t => (\n" +
"              <Text key={t.id} style={[s.tileTask, { fontSize: 12, lineHeight: 16 }]} numberOfLines={1}>{'- ' + t.title}</Text>\n" +
"            ))}\n" +
"            {open.length > 1 && <Text style={[s.tileTask, { fontSize: 12, lineHeight: 16 }]}>{'+' + (open.length - 1) + ' more'}</Text>}\n" +
"          </Pressable>\n";
src = src.slice(0, a) + tile + src.slice(b);

rep("      if (pageRef.current === 'notes' && viewRef.current === 'notes' && !editRef.current) return 'toRecord';\n      return null;\n    }\n    if (t === 'Today' && pageRef.current === 'notes') return viewRef.current === 'record' ? 'toNotesView' : 'toPlan';",
"      if (pageRef.current === 'notes' && viewRef.current === 'notes' && !editRef.current) return 'toRecord';\n      if (pageRef.current === 'notes' && viewRef.current === 'record') return 'toPhotos';\n      return null;\n    }\n    if (t === 'Today' && pageRef.current === 'notes') return viewRef.current === 'photos' ? 'toRecordView' : viewRef.current === 'record' ? 'toNotesView' : 'toPlan';");
rep("    } else if (kind === 'toNotesView') {\n      setNotesView('notes');",
"    } else if (kind === 'toPhotos') {\n      setNotesView('photos');\n    } else if (kind === 'toRecordView') {\n      setNotesView('record');\n    } else if (kind === 'toNotesView') {\n      setNotesView('notes');");

if (crlf) src = src.replace(/\n/g, '\r\n');
fs.writeFileSync(path, src);
console.log('Done. App.js is now v0.0.60.');
