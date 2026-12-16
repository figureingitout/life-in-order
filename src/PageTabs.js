import React from 'react';
import { View } from 'react-native';
import { Segmented } from './ui';

const TABS = [
  { id: 'plan', label: 'Day' },
  { id: 'notes', label: 'Notes' },
  { id: 'record', label: 'Audio' },
  { id: 'photos', label: 'Photos' },
];

// The Day / Notes / Audio / Photos row. App.js shows it under the title, so every one of those screens has it.
export default function PageTabs({ value, onChange }) {
  return (
    <View style={{ marginBottom: 6 }}>
      <Segmented slim items={TABS} value={value} onChange={onChange} />
    </View>
  );
}
