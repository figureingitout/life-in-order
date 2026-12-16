import React from 'react';
import { View, Text, Pressable } from 'react-native';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { err: null };
  }

  static getDerivedStateFromError(err) {
    return { err };
  }

  componentDidCatch(err) {
    if (this.props.onError) {
      try {
        this.props.onError(err);
      } catch (e) {}
    }
  }

  render() {
    if (!this.state.err) return this.props.children;
    const e = this.state.err;
    return (
      <View style={{ flex: 1, backgroundColor: '#0b1220', justifyContent: 'center', padding: 24 }}>
        <Text style={{ color: '#ff9797', fontSize: 20, fontWeight: '800' }}>Something went wrong</Text>
        <Text style={{ color: '#b8c5d8', marginTop: 10, fontSize: 15 }}>{String((e && e.message) || e)}</Text>
        <Pressable onPress={() => this.setState({ err: null })} style={{ marginTop: 20, padding: 14, borderRadius: 12, backgroundColor: '#78e2c3' }}>
          <Text style={{ color: '#10241f', fontWeight: '800', textAlign: 'center', fontSize: 16 }}>Try again</Text>
        </Pressable>
      </View>
    );
  }
}
