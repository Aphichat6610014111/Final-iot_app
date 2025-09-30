import React from 'react';
import { View, useWindowDimensions } from 'react-native';
import Settings from '../components/Settings';
import { colors } from '../styles/globalStyles';

export default function SettingsScreen() {
  return (
    <View style={{ flex: 1, backgroundColor: '#0A0A0A' }}>
      <Settings />
    </View>
  );
}
