import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { trackError, flushTrack } from './src/track';

// If a screen crashes, show a way back instead of a blank app, and count the error.
export default class Boundary extends React.Component {
  constructor(p) {
    super(p);
    this.state = { bad: false, n: 0 };
  }
  static getDerivedStateFromError() {
    return { bad: true };
  }
  componentDidCatch(e) {
    trackError('Crash: ' + ((e && e.message) || e));
    flushTrack();
  }
  render() {
    if (!this.state.bad) return <React.Fragment key={this.state.n}>{this.props.children}</React.Fragment>;
    return (
      <View style={{ flex: 1, backgroundColor: '#26282c', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Text style={{ color: '#edf1f8', fontSize: 20, fontWeight: '700', marginBottom: 8 }}>Something went wrong</Text>
        <Text style={{ color: '#b4bac3', fontSize: 15, textAlign: 'center', marginBottom: 20 }}>Your things are saved. Tap below to go back.</Text>
        <Pressable onPress={() => this.setState(c => ({ bad: false, n: c.n + 1 }))} accessibilityRole='button' style={{ backgroundColor: '#78e2c3', borderRadius: 12, paddingHorizontal: 22, paddingVertical: 12 }}>
          <Text style={{ color: '#10241f', fontSize: 16, fontWeight: '800' }}>Try again</Text>
        </Pressable>
      </View>
    );
  }
}
