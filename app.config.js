// Life In Order: app.json holds the settings. This file only sets the app version that Apple shows
// (for example 1.0.1) from the newest entry in src/Changelog.js, so the app, its Version history and
// App Store Connect always use the same number. The build number is counted by EAS.
const fs = require('fs');
const path = require('path');

module.exports = ({ config }) => {
  const text = fs.readFileSync(path.join(__dirname, 'src', 'Changelog.js'), 'utf8');
  const m = text.match(/\{\s*v:\s*'v?(\d+\.\d+\.\d+)'/);
  return { ...config, version: m ? m[1] : config.version };
};
