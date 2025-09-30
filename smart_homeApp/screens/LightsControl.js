import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, Switch, Alert } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { fetchSensorEntries, getCommands, postCommandForRoom } from '../services/api';
import { Dimensions, Platform } from 'react-native';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');
const wp = (p) => Math.round((p * screenWidth) / 100);
const hp = (p) => Math.round((p * screenHeight) / 100);
const spacing = { xs: 6, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 };
const dimensions = { cardMinHeight: 120, smallCardHeight: 70 };
const colors = { background: '#0A0A0A', primary: '#00D4FF', success: '#00FF88', surface: '#1A1A1A', textPrimary: '#FFFFFF', textSecondary: '#B0B0B0', border: '#333333', inactive: '#666666' };
const typography = { h2: { fontSize: 22, fontWeight: '700' }, body1: { fontSize: 16 }, body2: { fontSize: 14 } };
const commonStyles = { center: { alignItems: 'center', justifyContent: 'center' }, spaceBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, row: { flexDirection: 'row', alignItems: 'center' } };
const shadows = { small: Platform.select({ ios: { shadowColor:'#000', shadowOffset:{width:0,height:2}, shadowOpacity:0.1, shadowRadius:4 }, android: { elevation: 2 } }) };

const DEVICE_ID = 'esp32-01';

export default function LightsControl({ navigation }) {
  const [loading, setLoading] = useState(true);
  const [entries, setEntries] = useState([]);
  const [grouped, setGrouped] = useState({});
  const [commands, setCommands] = useState({});
  const [pending, setPending] = useState({});
  const [connected, setConnected] = useState(false);

  async function loadOnce() {
    setLoading(true);
    try {
      const data = await fetchSensorEntries();
      setEntries(Array.isArray(data) ? data : []);
      const g = {};
      (Array.isArray(data) ? data : []).forEach((d) => {
        const room = d.room || 'Unknown';
        if (!g[room]) g[room] = [];
        g[room].push(d);
      });
      for (const k of Object.keys(g)) g[k].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      setGrouped(g);
      setConnected(true);
    } catch (e) {
      console.warn('fetchSensorEntries failed', e && e.message ? e.message : e);
      setEntries([]);
      setGrouped({});
      setConnected(false);
    }

    try {
      const cmdResp = await getCommands(DEVICE_ID);
      setCommands((cmdResp && cmdResp.commands) ? cmdResp.commands : {});
      setConnected(true);
    } catch (e) {
      console.warn('getCommands failed', e && e.message ? e.message : e);
      setCommands({});
      setConnected(false);
    }

    setLoading(false);
  }

  useEffect(() => {
    let mounted = true;
    loadOnce();
    const id = setInterval(() => { if (mounted) loadOnce(); }, 10000);
    return () => { mounted = false; clearInterval(id); };
  }, []);

  // derive system indicators
  const latestTs = entries.length > 0 ? entries.reduce((a,b)=> new Date(a.timestamp || a) > new Date(b.timestamp || b) ? a : b).timestamp : null;
  const powerOn = latestTs ? (Date.now() - new Date(latestTs).getTime()) < 120000 : false; // online if seen in last 2 min

  let sensorAlert = false;
  try {
    for (const e of entries) {
      if (e.door_status && String(e.door_status).toLowerCase() === 'open') { sensorAlert = true; break; }
      if (typeof e.tcrt_value === 'number' && e.tcrt_value > 2000) { sensorAlert = true; break; }
      if (typeof e.ultrasonic_cm === 'number' && e.ultrasonic_cm < 10) { sensorAlert = true; break; }
    }
  } catch (e) {}

  const relayActive = Object.values(commands).some(v => String(v).toLowerCase() === 'on');
  const mode = commands && commands.mode ? String(commands.mode) : 'Auto';

  // room control keys
  const ROOM_KEYS = ['Living Room', 'Kitchen', 'Bedroom'];

  const toggleRoom = async (room) => {
    const current = !!(commands && commands[room] && (String(commands[room]).toLowerCase() === 'on' || commands[room] === true || commands[room] === 1 || commands[room] === '1'));
    const next = !current;
    setPending(p => ({ ...p, [room]: true }));
    setCommands(c => ({ ...c, [room]: next ? 'on' : 'off' }));
    try {
      await postCommandForRoom(DEVICE_ID, room, next ? 'on' : 'off');
    } catch (err) {
      console.warn('postCommandForRoom failed', err && err.message ? err.message : err);
      Alert.alert('Failed', 'Could not send command to server.');
      // revert
      setCommands(c => ({ ...c, [room]: current ? 'on' : 'off' }));
    } finally {
      setPending(p => ({ ...p, [room]: false }));
    }
  };

  if (loading) return (
    <View style={[styles.center, { backgroundColor: colors.background }]}>
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  );

  return (
    <ScrollView contentContainerStyle={styles.contentContainerCentered} style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={styles.contentWrapper}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <MaterialIcons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.title}>Lights & System</Text>
          <View style={{ width: 24 }} />
        </View>

        {/* System indicators (5) */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>System</Text>
          <View style={styles.indRow}><View style={[styles.indDot, powerOn ? styles.green : styles.gray]} /><Text style={styles.indLabel}>Power</Text><Text style={styles.indState}>{powerOn ? 'On' : 'Off'}</Text></View>
          <View style={styles.indRow}><View style={[styles.indDot, sensorAlert ? styles.yellow : styles.gray]} /><Text style={styles.indLabel}>Sensor Alert</Text><Text style={styles.indState}>{sensorAlert ? 'Alert' : 'Normal'}</Text></View>
          <View style={styles.indRow}><View style={[styles.indDot, relayActive ? styles.red : styles.gray]} /><Text style={styles.indLabel}>Relay Output</Text><Text style={styles.indState}>{relayActive ? 'Active' : 'Idle'}</Text></View>
          <View style={styles.indRow}><View style={[styles.indDot, connected ? styles.blue : styles.gray]} /><Text style={styles.indLabel}>Connection</Text><Text style={styles.indState}>{connected ? 'Connected' : 'Disconnected'}</Text></View>
          <View style={styles.indRow}><View style={[styles.indDot, styles.purple]} /><Text style={styles.indLabel}>Mode</Text><Text style={styles.indState}>{mode}</Text></View>
        </View>

        {/* Room controls (3) */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Room Controls</Text>
          {ROOM_KEYS.map((room) => {
            const isOn = !!(commands && commands[room] && (String(commands[room]).toLowerCase() === 'on' || commands[room] === true || commands[room] === 1 || commands[room] === '1'));
            return (
              <View key={room} style={styles.roomRow}>
                <View>
                  <Text style={styles.roomName}>{room === 'Living Room' ? 'Room 1 Light' : room === 'Kitchen' ? 'Room 2 Light' : 'Room 3 Light'}</Text>
                  <Text style={styles.roomSub}>{room}</Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Switch 
                    value={isOn} 
                    onValueChange={() => toggleRoom(room)} 
                    disabled={!!pending[room]}
                    trackColor={{ false: '#444444', true: '#00D4FF' }}
                    thumbColor={isOn ? '#FFFFFF' : '#AAAAAA'}
                  />
                </View>
              </View>
            );
          })}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { 
    flex: 1, 
    ...commonStyles.center, 
    backgroundColor: colors.background 
  },
  header: {
    ...commonStyles.spaceBetween,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: {
    width: dimensions.iconButtonSize,
    height: dimensions.iconButtonSize,
    borderRadius: dimensions.iconButtonSize / 2,
    backgroundColor: colors.surfaceLight,
    ...commonStyles.center,
  },
  title: {
    ...typography.h2,
  },
  section: { 
    ...commonStyles.card,
    marginBottom: spacing.md,
  },
  sectionTitle: { 
    ...typography.h5,
    marginBottom: spacing.sm,
  },
  indRow: { 
    ...commonStyles.row,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  indDot: { 
    width: wp(3.5),
    height: wp(3.5),
    borderRadius: wp(1.75),
    marginRight: spacing.md,
  },
  indLabel: { 
    flex: 1,
    ...typography.body1,
  },
  indState: { 
    ...typography.body2,
    color: colors.textSecondary,
  },
  green: { backgroundColor: colors.success },
  yellow: { backgroundColor: colors.warning },
  red: { backgroundColor: colors.error },
  blue: { backgroundColor: colors.primary },
  purple: { backgroundColor: '#BB86FC' },
  gray: { backgroundColor: colors.inactive },
  roomRow: { 
    ...commonStyles.spaceBetween,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  roomName: { 
    ...typography.h6,
  },
  roomSub: { 
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.xs / 2,
  }
  ,
  contentContainerCentered: {
    flexGrow: 1,
    alignItems: 'stretch',
    paddingVertical: 20,
  },
  contentWrapper: {
    width: '100%',
    maxWidth: 1100,
    paddingHorizontal: 20,
  },
});
