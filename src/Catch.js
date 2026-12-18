import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { trackError, flushTrack } from './track';

// Wraps one screen (the camera's markup, for example). If it breaks, show "Something went wrong"
// with a way out instead of closing the app, and count the error (only the screen name and message).
export default class Catch extends React.Component {
  constructor(p) {
    super(p);
    this.state = { bad: false };
  }
  static getDerivedStateFromError() {
    return { bad: true };
  }
  componentDidCatch(e) {
    trackError((this.props.where || 'Screen') + ': ' + String((e && e.message) || e).slice(0, 120));
    flushTrack();
  }
  render() {
    if (!this.state.bad) return this.props.children;
    return (
      <View style={{ flex: 1, minHeight: 240, backgroundColor: '#111214', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Text style={{ color: '#edf1f8', fontSize: 20, fontWeight: '700', marginBottom: 8 }}>Something went wrong</Text>
        <Text style={{ color: '#b4bac3', fontSize: 15, textAlign: 'center', marginBottom: 20 }}>Nothing else was lost. Close this and try again.</Text>
        <Pressable onPress={() => { this.setState({ bad: false }); if (this.props.onClose) this.props.onClose(); }} accessibilityRole='button' style={{ backgroundColor: '#78e2c3', borderRadius: 12, paddingHorizontal: 22, paddingVertical: 12 }}>
          <Text style={{ color: '#10241f', fontSize: 16, fontWeight: '800' }}>Close</Text>
        </Pressable>
      </View>
    );
  }
}
