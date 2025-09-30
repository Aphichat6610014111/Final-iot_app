import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Alert, Image, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { postCommands, getCommands, fetchSensorData, postCommandForRoom } from '../services/api';
import { Dimensions, Platform } from 'react-native';

// Local style tokens (file-scoped)
const { width: screenWidth, height: screenHeight } = Dimensions.get('window');
const wp = (p) => Math.round((p * screenWidth) / 100);
const hp = (p) => Math.round((p * screenHeight) / 100);
const spacing = { xs: 6, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 };

// Expand dimension tokens used across the screen
const dimensions = {
  cardMinHeight: 120,
  roomImageSize: 100,
  borderRadius: 12,
  buttonBorderRadius: 10,
  cardBorderRadius: 12
};

// Color tokens (add success & surfaceLight used elsewhere)
const colors = {
  background: '#0A0A0A',
  surface: '#1A1A1A',
  surfaceLight: '#222428',
  textPrimary: '#FFFFFF',
  textSecondary: '#B0B0B0',
  primary: '#00D4FF',
  border: '#333333',
  success: '#34C759',
  error: '#FF6B6B',
  warning: '#FFB800'
};

// Typography tokens used by this screen
const typography = {
  h1: { fontSize: 28, fontWeight: '700' },
  h2: { fontSize: 24, fontWeight: '700' },
  h3: { fontSize: 20, fontWeight: '700' },
  h4: { fontSize: 18, fontWeight: '600', color: colors.textPrimary },
  h5: { fontSize: 16, fontWeight: '600' },
  h6: { fontSize: 14, fontWeight: '600' },
  body1: { fontSize: 16 },
  body2: { fontSize: 14, color: colors.textSecondary },
  body3: { fontSize: 13 },
  caption: { fontSize: 12 },
  button: { fontSize: 14, fontWeight: '700' },
  buttonSmall: { fontSize: 13 }
};

// Shadows (small/medium/large)
const shadows = {
  small: Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width:0, height:2 }, shadowOpacity: 0.06, shadowRadius: 4 }, android: { elevation: 2 }, web: { boxShadow: '0 4px 10px rgba(0,0,0,0.06)' } }),
  medium: Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width:0, height:4 }, shadowOpacity: 0.15, shadowRadius: 8 }, android: { elevation: 4 }, web: { boxShadow: '0 8px 20px rgba(0,0,0,0.12)' } }),
  large: Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width:0, height:8 }, shadowOpacity: 0.2, shadowRadius: 12 }, android: { elevation: 8 }, web: { boxShadow: '0 18px 36px rgba(0,0,0,0.18)' } })
};

const commonStyles = { row: { flexDirection: 'row', alignItems: 'center' } };

export default function RoomDetailScreen({ route, navigation }) {
  const { roomName } = route.params || { roomName: 'Room' };
  const DEVICE_ID = 'esp32-01'; // keep in sync with backend/main.py

  const [loading, setLoading] = useState(false);
  const [bulbs, setBulbs] = useState({});
  const [bulbPending, setBulbPending] = useState({});
  const [sensors, setSensors] = useState(null);
  const [deviceLastSeen, setDeviceLastSeen] = useState(null); // ISO timestamp from backend

  // Use runtime window width so the big circle scales correctly on web and mobile
  const { width: windowWidth } = useWindowDimensions();
  // Compute a capped big circle size (45% of width but no larger than 360px)
  const BIG_CIRCLE_RATIO = 0.45;
  const BIG_CIRCLE_MAX = 360; // px - cap to avoid full-screen circles on desktop
  const bigCircleSize = Math.min(Math.round(windowWidth * BIG_CIRCLE_RATIO), BIG_CIRCLE_MAX);
  const bigBulbSize = Math.max(24, Math.round(bigCircleSize * 0.22));
  

  // Per-room model: each room is treated as a single logical bulb identifier (room name)

  const ROOM_IMAGES = {
    'Living Room': require('../assets/Living Room.avif'),
    'Kitchen': require('../assets/Kitchen.jpg'),
    'Bedroom': require('../assets/Bedroom.jpg'),
  };

  useEffect(() => {
    navigation.setOptions({ title: roomName });
    let mounted = true;

    async function load() {
      // 1) Try to load cached commands so UI can render immediately
      let hadCache = false;
      try {
        const cached = await AsyncStorage.getItem(`cached_cmds_${DEVICE_ID}`);
        if (cached) {
          const cmds = JSON.parse(cached);
          setBulbs((prev) => {
            const next = { ...prev };
            for (const [room, val] of Object.entries(cmds)) {
              next[room] = String(val).toLowerCase() === 'on' || val === true || val === 1 || val === '1';
            }
            return next;
          });
          hadCache = true;
        }
      } catch (e) {
        // ignore cache parse errors
      }

      // Show loading only if we had no cache to display
      if (!hadCache) setLoading(true);

      // 2) Fetch latest commands (do not block sensor fetch) and update cache
      getCommands(DEVICE_ID).then((resp) => {
        if (!mounted) return;
        const cmds = resp && resp.commands ? resp.commands : {};
        setBulbs((prev) => {
          const next = { ...prev };
          for (const [room, val] of Object.entries(cmds)) {
            next[room] = String(val).toLowerCase() === 'on' || val === true || val === 1 || val === '1';
          }
          return next;
        });
        // cache for next open
        try { AsyncStorage.setItem(`cached_cmds_${DEVICE_ID}`, JSON.stringify(cmds)).catch(()=>{}); } catch(e) {}
      }).catch((err) => {
        console.warn('getCommands failed', err && err.message ? err.message : err);
      }).finally(() => {
        if (mounted) setLoading(false);
      });

      // 3) Fetch sensors in background and update when ready (don't block UI)
      fetchSensorData().then((sensorResp) => {
        if (!mounted) return;
        if (sensorResp) {
          setSensors(sensorResp.sensors || null);
          if (sensorResp.ts) setDeviceLastSeen(sensorResp.ts);
        }
      }).catch(() => {
        // ignore sensor fetch errors for UI responsiveness
      });
    }

    load();
    return () => { mounted = false; };
  }, []);

  const toggleBulb = async (roomKey) => {
    const nextState = !bulbs[roomKey];
    // optimistic UI per-room
    setBulbPending((p) => ({ ...p, [roomKey]: true }));
    setBulbs((p) => ({ ...p, [roomKey]: nextState }));
    try {
      await postCommandForRoom(DEVICE_ID, roomKey, nextState ? 'on' : 'off');
    } catch (err) {
      console.warn('postCommandForRoom failed', err && err.message ? err.message : err);
      Alert.alert('Failed', 'Could not send command to server.');
      // revert optimistic update
      setBulbs((p) => ({ ...p, [roomKey]: !nextState }));
    } finally {
      setBulbPending((p) => ({ ...p, [roomKey]: false }));
    }
  };

  const bulbsForRoom = [roomName];

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}> 
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  // main bulb for big control - choose first bulb in room or fallback
  const mainBulb = bulbsForRoom[0];
  const mainOn = bulbs[mainBulb];

  const onMainToggle = () => toggleBulb(mainBulb);

  

  return (
  <View style={[styles.screen, { backgroundColor: colors.background }]}> 
      <View style={styles.topHeader}>
        <View>
          <Text style={[styles.title, { color: colors.textPrimary }]}>{roomName}</Text>
          <Text style={[styles.subtitleSmall, { color: colors.textSecondary }]}>Smart Light</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <View style={ deviceLastSeen && (Date.now() - new Date(deviceLastSeen).getTime()) < 90000 ? [styles.statusPillOnline, { backgroundColor: colors.success }] : [styles.statusPillOffline, { backgroundColor: colors.surfaceLight }] }>
            <Text style={[styles.statusText, { color: deviceLastSeen && (Date.now() - new Date(deviceLastSeen).getTime()) < 90000 ? '#042a12' : colors.textPrimary }]}>{ deviceLastSeen && (Date.now() - new Date(deviceLastSeen).getTime()) < 90000 ? 'Online' : 'Offline' }</Text>
          </View>
          <View style={{ height: 8 }} />
          <View style={styles.tempBubble}><Text style={{fontWeight:'700'}}>{sensors && sensors[roomName] && sensors[roomName].temp ? Math.round(sensors[roomName].temp) + '°' : '-'}</Text></View>
          {deviceLastSeen ? <Text style={styles.lastSeen}>Last: {new Date(deviceLastSeen).toLocaleTimeString()}</Text> : null}
        </View>
      </View>

      <View style={styles.centerLarge}>
        <TouchableOpacity
          style={[
            styles.bigCircle,
            { width: bigCircleSize, height: bigCircleSize, borderRadius: bigCircleSize / 2 },
            mainOn ? styles.bigCircleOn : styles.bigCircleOff
          ]}
          onPress={onMainToggle}
          activeOpacity={0.8}
        >
          <Text style={[styles.bigBulb, { fontSize: bigBulbSize }]}>{mainOn ? '💡' : '💡'}</Text>
        </TouchableOpacity>

        <View style={styles.smallBulbsRow}>
          {bulbsForRoom.map((b, idx) => (
            <TouchableOpacity key={b} style={[styles.smallBulb, bulbs[b] ? styles.smallBulbOn : styles.smallBulbOff]} onPress={() => toggleBulb(b)} disabled={!!bulbPending[b]}>
              <Text style={{fontSize:12, fontWeight:'700'}}>LR {idx+1}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.actionsRow}>
          <TouchableOpacity style={styles.actionBtn} onPress={() => Alert.alert('Power Saving', 'Not implemented')}>
            <Text style={{color:'#0f62fe', fontWeight:'700'}}>POWER SAVING</Text>
          </TouchableOpacity>
            <TouchableOpacity style={[styles.actionBtn, {borderColor: colors.error}]} onPress={() => { bulbsForRoom.forEach(b=>{ if (bulbs[b]) toggleBulb(b); }); }}>
              <Text style={{color: colors.error, fontWeight:'700'}}>POWER OFF</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.actionBtn, {borderColor: colors.primary}]} onPress={() => navigation.navigate('Home', { screen: 'RoomSchedule', params: { roomName } })}>
              <Text style={{color: colors.primary, fontWeight:'700'}}>SCHEDULE</Text>
            </TouchableOpacity>
        </View>

        {/* Brightness control removed as requested */}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  title: { fontSize: typography.h3.fontSize, fontWeight: typography.h3.fontWeight, color: colors.textPrimary },
  subtitle: { color: colors.textSecondary, marginTop: spacing.xs },
  subtitleSmall: { color: colors.textSecondary, marginTop: spacing.xs, fontSize: typography.caption.fontSize },
  topHeader: { padding: spacing.md, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tempBubble: { backgroundColor: colors.surface, padding: spacing.sm, borderRadius: dimensions.borderRadius, ...shadows.small },
  statusPillOnline: { backgroundColor: colors.success, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: dimensions.borderRadius },
  statusPillOffline: { backgroundColor: colors.surfaceLight, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: dimensions.borderRadius },
  statusText: { fontWeight: '700', color: colors.textPrimary },
  lastSeen: { fontSize: typography.caption.fontSize, color: colors.textSecondary, marginTop: spacing.xs },
  centerLarge: { alignItems: 'center', paddingTop: spacing.lg },
  bigCircle: { width: wp(45), height: wp(45), borderRadius: wp(45)/2, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg, backgroundColor: colors.surface },
  bigCircleOn: { shadowColor: colors.primary, shadowOpacity: 0.15, shadowRadius: 20, ...shadows.large },
  bigCircleOff: { shadowColor: '#000', shadowOpacity: 0.02, shadowRadius: 4, ...shadows.small },
  bigBulb: { fontSize: fontSizeOr(48, typography.h2.fontSize) },
  smallBulbsRow: { flexDirection: 'row', marginTop: spacing.sm, marginBottom: spacing.md },
  smallBulb: { width: wp(12), height: wp(12), borderRadius: dimensions.borderRadius, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', marginHorizontal: spacing.xs },
  smallBulbOn: { borderWidth: 2, borderColor: colors.primary },
  smallBulbOff: { borderWidth: 1, borderColor: colors.border },
  actionsRow: { flexDirection: 'row', marginTop: spacing.md },
  actionBtn: { backgroundColor: colors.surface, padding: spacing.md, borderRadius: dimensions.buttonBorderRadius, marginHorizontal: spacing.sm, borderWidth: 1, borderColor: colors.border },
  sliderLabel: { color: colors.textSecondary, fontWeight: '700' },
  list: { padding: spacing.md },
  item: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.md, backgroundColor: colors.surface, borderRadius: dimensions.cardBorderRadius, marginBottom: spacing.md },
  itemTitle: { fontWeight: '700', color: colors.textPrimary },
  itemSub: { color: colors.textSecondary },
  indicator: { width: 44, height: 28, borderRadius: 6, backgroundColor: colors.primary },
});

// helper: fontSize fallback for older code
function fontSizeOr(fallback, other) {
  return (other && typeof other === 'number') ? other : fallback;
}
