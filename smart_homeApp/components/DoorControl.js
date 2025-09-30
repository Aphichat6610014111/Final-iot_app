import React, { useState } from 'react';
import { View, Text, Button, StyleSheet } from 'react-native';
import { postDoor } from '../services/api';

const DoorControl = () => {
  const [loading, setLoading] = useState(false);
  const [state, setState] = useState(null);

  const toggle = async () => {
    try {
      setLoading(true);
      const resp = await postDoor();
      setState(resp);
    } catch (e) {
      console.warn('door post failed', e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Door Control</Text>
      <Button title={loading ? 'Working...' : 'Toggle Door'} onPress={toggle} disabled={loading} />
      {state && <Text style={styles.result}>{JSON.stringify(state)}</Text>}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { padding: 12 },
  title: { fontWeight: '600', marginBottom: 8 },
  result: { marginTop: 12 },
});

export default DoorControl;
