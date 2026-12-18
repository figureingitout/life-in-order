// The Lock Screen and Control Center "Record" buttons. Built into the iPhone app by @bacons/apple-targets.
// Expo Go ignores this folder.
/** @type {import('@bacons/apple-targets/app.plugin').Config} */
module.exports = {
  type: 'widget',
  name: 'RecordWidget',
  displayName: 'Record',
  bundleIdentifier: '.recordwidget',
  deploymentTarget: '18.0',
  frameworks: ['SwiftUI', 'WidgetKit', 'AppIntents', 'ActivityKit', 'AVFoundation'],
};
