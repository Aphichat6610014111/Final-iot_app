import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

const History = () => {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>History (coming soon)</Text>
      <Text>Temperature, Humidity and Distance graphs will be shown here.</Text>
    </View>
  );
};

const styles = StyleSheet.create({ container: { padding: 12 }, title: { fontWeight: '600', marginBottom: 8 } });

export default History;
