import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, Button, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYS = { API_KEY: 'api_key', REFRESH: 'refresh_interval', TCRT: 'tcrt_threshold', TEMP: 'temp_threshold', HUM: 'hum_threshold' };

const Settings = () => {
  const [apiKey, setApiKey] = useState('');
  const [refresh, setRefresh] = useState('5');
  const [tcrt, setTcrt] = useState('2000');
  const [tempThresh, setTempThresh] = useState('35');
  const [humThresh, setHumThresh] = useState('80');

  useEffect(() => {
    (async () => {
      const a = await AsyncStorage.getItem(KEYS.API_KEY);
      const r = await AsyncStorage.getItem(KEYS.REFRESH);
      const t = await AsyncStorage.getItem(KEYS.TCRT);
      if (a) setApiKey(a);
  if (r) setRefresh(r);
  if (t) setTcrt(t);
  const tt = await AsyncStorage.getItem(KEYS.TEMP);
  const hh = await AsyncStorage.getItem(KEYS.HUM);
  if (tt) setTempThresh(tt);
  if (hh) setHumThresh(hh);
    })();
  }, []);

  const save = async () => {
  await AsyncStorage.setItem(KEYS.API_KEY, apiKey);
  await AsyncStorage.setItem(KEYS.REFRESH, refresh);
  await AsyncStorage.setItem(KEYS.TCRT, tcrt);
  await AsyncStorage.setItem(KEYS.TEMP, tempThresh);
  await AsyncStorage.setItem(KEYS.HUM, humThresh);
    alert('Saved');
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>API Key</Text>
      <TextInput style={styles.input} value={apiKey} onChangeText={setApiKey} />

      <Text style={styles.label}>Refresh Interval (seconds)</Text>
      <TextInput style={styles.input} value={refresh} onChangeText={setRefresh} keyboardType="numeric" />

      <Text style={styles.label}>TCRT Threshold</Text>
      <TextInput style={styles.input} value={tcrt} onChangeText={setTcrt} keyboardType="numeric" />

      <Button title="Save" onPress={save} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { padding: 12 },
  label: { marginTop: 8, color: '#333' },
  input: { borderWidth: 1, borderColor: '#ddd', padding: 8, borderRadius: 6, marginTop: 4 },
});

export default Settings;
