// Patches App.js to v0.0.61 (drag onto time slots). Run: node patch-app2.js
const fs = require('fs');
const path = process.argv[2] || 'App.js';
let raw = fs.readFileSync(path, 'utf8');
const crlf = raw.indexOf('\r\n') >= 0;
let src = raw.replace(/\r\n/g, '\n');
if (src.indexOf('onDragEndCore') >= 0) { console.log('Already patched.'); process.exit(0); }

function rep(a, b) {
  const n = src.split(a).length - 1;
  if (n !== 1) { console.error('STOP: could not find a piece of App.js exactly once: ' + a.slice(0, 70)); process.exit(1); }
  src = src.replace(a, () => b);
}

rep("const VERSION = 'v0.0.60';", "const VERSION = 'v0.0.61';");
rep("  const onDragEnd = (x, y, t) => {", "  const onDragEndCore = (x, y, t) => {");
rep("  const askAI = async mode => {", "  const onDragEnd = (x, y, t) => {\n    const hitNow = x >= 0 ? hitTile(x, y) : null;\n    onDragEndCore(x, y, t);\n    return !!hitNow;\n  };\n\n  const askAI = async mode => {");

if (crlf) src = src.replace(/\n/g, '\r\n');
fs.writeFileSync(path, src);
console.log('Done. App.js is now v0.0.61.');
