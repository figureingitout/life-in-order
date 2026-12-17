// The iPhone alarm add-on. It is only in builds made after v0.0.136, so it may be missing (Expo Go, older builds).
let kit = null;
try {
  kit = require('react-native-ios-alarmkit');
} catch (e) {
  kit = null;
}
export default kit;
