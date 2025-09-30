import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, FlatList, Alert, TextInput, Switch } from 'react-native';
import { getSchedulesForDevice, createSchedule, deleteSchedule } from '../services/api';

export default function RoomScheduleScreen({ route, navigation }) {
  const { roomName } = route.params || { roomName: 'Room' };
  const DEVICE_ID = 'esp32-01';

  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [timeValue, setTimeValue] = useState('07:00');
  const [enabled, setEnabled] = useState(true);
  const [stateValue, setStateValue] = useState('off');

  useEffect(() => {
    navigation.setOptions({ title: `${roomName} Schedule` });
    let mounted = true;
    async function load() {
      setLoading(true);
      try {
        const resp = await getSchedulesForDevice(DEVICE_ID);
        if (!mounted) return;
        const list = resp && resp.schedules ? resp.schedules : [];
        // filter for this room
        setSchedules(list.filter(s => s.room === roomName));
      } catch (err) {
        console.warn('Failed to load schedules', err && err.message ? err.message : err);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => { mounted = false; };
  }, []);

  const onCreate = async () => {
    try {
      const body = { device_id: DEVICE_ID, room: roomName, time: timeValue, state: stateValue, days: [], enabled };
      const resp = await createSchedule(body);
      Alert.alert('Created');
      setSchedules(s => [resp.schedule, ...s]);
    } catch (e) {
      console.warn('Create schedule failed', e && e.message ? e.message : e);
      Alert.alert('Failed to create schedule');
    }
  };

  const onDelete = (id) => {
    Alert.alert('Delete', 'Delete this schedule?', [
      { text: 'Cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try {
          await deleteSchedule(id);
          setSchedules(s => s.filter(x => x._id !== id));
        } catch (e) {
          Alert.alert('Failed to delete');
        }
      }}
    ]);
  };

  return (
    <View style={styles.screen}>
      <View style={{ padding: 12 }}>
        <Text style={{ marginBottom: 8 }}>New schedule for {roomName}</Text>
        <TextInput value={timeValue} onChangeText={setTimeValue} style={{ borderWidth: 1, padding: 8, borderRadius: 8, marginBottom: 8 }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
          <Text style={{ marginRight: 8 }}>Action</Text>
          <TouchableOpacity onPress={() => setStateValue('on')} style={[{ padding: 8, borderRadius: 6, marginRight: 8 }, stateValue === 'on' ? { backgroundColor: '#0f62fe' } : { borderWidth: 1, backgroundColor: '#fff' }]}>
            <Text style={{ color: stateValue === 'on' ? '#fff' : '#000' }}>ON</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setStateValue('off')} style={[{ padding: 8, borderRadius: 6 }, stateValue === 'off' ? { backgroundColor: '#ff4d4f' } : { borderWidth: 1, backgroundColor: '#fff' }]}>
            <Text style={{ color: stateValue === 'off' ? '#fff' : '#000' }}>OFF</Text>
          </TouchableOpacity>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
          <Text style={{ marginRight: 8 }}>Enabled</Text>
          <Switch value={enabled} onValueChange={setEnabled} />
        </View>
        <TouchableOpacity style={styles.btn} onPress={onCreate}><Text style={{ color: 'white' }}>Create</Text></TouchableOpacity>
      </View>

      <FlatList data={schedules} keyExtractor={(i) => i._id} renderItem={({ item }) => (
        <View style={styles.item}>
          <View>
            <Text style={{ fontWeight: '700' }}>{item.time} — {item.state}</Text>
            <Text style={{ color: '#666' }}>{item.days && item.days.length ? `Days: ${item.days.join(',')}` : 'Every day'}</Text>
          </View>
          <TouchableOpacity onPress={() => onDelete(item._id)} style={{ padding: 8 }}>
            <Text style={{ color: '#ff4d4f' }}>Delete</Text>
          </TouchableOpacity>
        </View>
      )} ListEmptyComponent={() => <View style={{ padding: 12 }}><Text>No schedules</Text></View>} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f6f7fb' },
  btn: { backgroundColor: '#0f62fe', padding: 12, borderRadius: 8, alignItems: 'center' },
  item: { padding: 12, backgroundColor: '#fff', borderRadius: 8, margin: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }
});
