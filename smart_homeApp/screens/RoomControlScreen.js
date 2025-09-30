import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Image, Switch, Alert, ActivityIndicator } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Dimensions, Platform } from 'react-native';

// Local style tokens (file-scoped)
const { width: screenWidth, height: screenHeight } = Dimensions.get('window');
const wp = (p) => Math.round((p * screenWidth) / 100);
const hp = (p) => Math.round((p * screenHeight) / 100);
const spacing = { xs: 6, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 };
const dimensions = { cardMinHeight: 120, smallCardHeight: 70, roomImageSize: 100, borderRadius: 12, cardBorderRadius: 12 };
const colors = { background: '#0A0A0A', surface: '#1A1A1A', surfaceLight: '#2A2A2A', textPrimary: '#FFFFFF', textSecondary: '#B0B0B0', primary: '#00D4FF', success: '#00FF88', inactive: '#666666', border: '#333333', error: '#FF6B6B' };
const typography = { h6: { fontSize: 16, fontWeight: '600', color: colors.textPrimary }, body2: { fontSize: 14, color: colors.textSecondary }, caption: { fontSize: 12, color: colors.textSecondary } };
const shadows = { medium: Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width:0, height:4 }, shadowOpacity: 0.15, shadowRadius: 8 }, android: { elevation: 4 } }) };
const commonStyles = { row: { flexDirection: 'row', alignItems: 'center' }, spaceBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, center: { alignItems: 'center', justifyContent: 'center' } };
import { fetchSensorData, postCommandForRoom, getCommands } from '../services/api';
import AsyncStorage from '@react-native-async-storage/async-storage';
// ResponsiveContainer removed - using ScrollView + content wrapper

export default function RoomControlScreen({ route, navigation }) {
  const { roomData } = route.params;
  // Require an explicit device id from navigation params; do NOT fallback to a default.
  const DEVICE_ID = roomData && (roomData.deviceId || roomData.device_id) ? (roomData.deviceId || roomData.device_id) : null;
  
  // Device states (only A/C and Light are needed per request)
  const [devices, setDevices] = useState(() => ({
    ac: roomData && (roomData.ac === true || String(roomData.ac).toLowerCase() === 'on') ? true : true,
    light: roomData && (roomData.lightStatus === 'on' || roomData.light === true) ? true : false,
  }));

  // Environmental data (来自 backend DHT11)
  const [environmentData, setEnvironmentData] = useState({
    temperature: roomData && roomData.temp ? roomData.temp : 'N/A',
    humidity: roomData && roomData.humidity ? roomData.humidity : 'N/A',
    co2: 'Normal',
  });

  const [deviceLoading, setDeviceLoading] = useState({});

  // Only show A/C and Light
  const deviceConfig = [
    { key: 'ac', name: 'A/C', icon: 'ac-unit' },
    { key: 'light', name: 'Light', icon: 'lightbulb' },
  ];

  // Load latest sensor data for this room (DHT11 etc.)
  const loadRoomData = useCallback(async () => {
    try {
      // 1) Try to load cached commands so UI can render immediately (fast UX)
      try {
        const cached = await AsyncStorage.getItem(`cached_cmds_${DEVICE_ID}`);
        if (cached) {
          const cmds = JSON.parse(cached);
          const val = cmds && (cmds[roomData.name] ?? cmds[String(roomData.name).toLowerCase()]);
          if (typeof val !== 'undefined') {
            setDevices(prev => ({ ...prev, light: String(val).toLowerCase() === 'on' || val === true }));
          }
        }
      } catch (e) {
        // ignore cache errors
      }

      // Also check for a local light override for immediate UX (will be overridden by server data when fetched)
      try {
        const lightKey = `light_override:${roomData.name}`;
        const lightStored = await AsyncStorage.getItem(lightKey);
        if (lightStored !== null) {
          const lightBool = lightStored === 'true';
          setDevices(prev => ({ ...prev, light: lightBool }));
        }
      } catch (e) {
        console.warn('Failed to load persisted Light override:', e && e.message ? e.message : e);
      }


      // First, fetch stored commands for the device so UI reflects command DB (authoritative for toggles)
      try {
        if (DEVICE_ID) {
          const cmdsResp = await getCommands(DEVICE_ID);
          if (cmdsResp && cmdsResp.commands) {
            const cmds = cmdsResp.commands;
            const roomKey = roomData.name || '';
            const roomKeyLower = String(roomKey).toLowerCase();
            const resolvedFromCommands = {};
            for (const k of Object.keys(cmds)) {
              const kn = String(k).toLowerCase();
              const val = cmds[k];
              if (kn === roomKeyLower || kn.includes(roomKeyLower) || kn.includes('light')) {
                if (kn.includes('light') || kn === roomKeyLower) resolvedFromCommands.light = String(val).toLowerCase() === 'on' || val === true;
              }
            }
            if (Object.keys(resolvedFromCommands).length > 0) setDevices(prev => ({ ...prev, ...resolvedFromCommands }));

            // If a local light override exists but server commands now confirm that state,
            // remove the local override so it doesn't persist unnecessarily.
            try {
              const lightKey = `light_override:${roomData.name}`;
              const localOverride = await AsyncStorage.getItem(lightKey);
              if (localOverride !== null && typeof resolvedFromCommands.light !== 'undefined') {
                const overrideBool = localOverride === 'true';
                if (overrideBool === !!resolvedFromCommands.light) {
                  await AsyncStorage.removeItem(lightKey);
                }
              }
            } catch (e) {
              // ignore override-clear errors
            }

            // Cache fetched commands for faster subsequent loads
            try { await AsyncStorage.setItem(`cached_cmds_${DEVICE_ID}`, JSON.stringify(cmds)); } catch(e) { }
          }
        }
      } catch (e) {
        console.warn('getCommands failed:', e && e.message ? e.message : e);
      }

      // Next, fetch sensor docs to populate environment (and only use sensor device fields
      // to fill missing values that commands didn't provide).
      const result = await fetchSensorData();
      // fetchSensorData returns an object { device_id, ts, sensors: { RoomName: { temp, hum, ... } } }
      const sensors = result && result.sensors ? result.sensors : {};
      const roomSensors = sensors[roomData.name] || sensors[String(roomData.name).toLowerCase()] || {};

      // Update environment stats if available
      if (roomSensors) {
        setEnvironmentData(prev => ({
          ...prev,
          temperature: typeof roomSensors.temp === 'number' ? `${roomSensors.temp}°C` : (roomSensors.temp ? String(roomSensors.temp) : prev.temperature),
          humidity: typeof roomSensors.hum === 'number' ? `${roomSensors.hum}%` : (roomSensors.hum ? String(roomSensors.hum) : prev.humidity),
        }));
      }

      // Only reconcile device states from sensor doc if the command DB did not provide them
      const resolvedDevices = {};
      if (roomSensors) {
        if (typeof roomSensors.light === 'boolean' && typeof devices.light === 'undefined') resolvedDevices.light = !!roomSensors.light;
        else if (typeof roomSensors.lightStatus === 'string' && typeof devices.light === 'undefined') resolvedDevices.light = String(roomSensors.lightStatus).toLowerCase() === 'on';
        else if (typeof roomSensors.light_on === 'boolean' && typeof devices.light === 'undefined') resolvedDevices.light = !!roomSensors.light_on;

        if (typeof roomSensors.ac === 'boolean' && typeof devices.ac === 'undefined') resolvedDevices.ac = !!roomSensors.ac;
        else if (typeof roomSensors.ac_on === 'boolean' && typeof devices.ac === 'undefined') resolvedDevices.ac = !!roomSensors.ac_on;
        else if (typeof roomSensors.acStatus === 'string' && typeof devices.ac === 'undefined') resolvedDevices.ac = String(roomSensors.acStatus).toLowerCase() === 'on';
      }
      if (Object.keys(resolvedDevices).length > 0) {
        setDevices(prev => ({ ...prev, ...resolvedDevices }));
      }

      // Load persisted A/C state from AsyncStorage (AC is simulated/local-only)
      try {
        const acKey = `ac_state:${roomData.name}`;
        const acStored = await AsyncStorage.getItem(acKey);
        if (acStored !== null) {
          const acBool = acStored === 'true';
          setDevices(prev => ({ ...prev, ac: acBool }));
        }
      } catch (e) {
        console.warn('Failed to load persisted AC state:', e && e.message ? e.message : e);
      }
    } catch (err) {
      console.warn('loadRoomData failed:', err && err.message ? err.message : err);
    }
  }, [roomData.name]);

  useEffect(() => {
    loadRoomData();
    const id = setInterval(loadRoomData, 10_000); // refresh every 10s
    return () => clearInterval(id);
  }, [loadRoomData]);

  // Toggle device state with optimistic update; deviceKey corresponds to backend device name
  const toggleDevice = async (deviceKey) => {
    const current = !!devices[deviceKey];
    const newVal = !current;
    // optimistic
    setDevices(prev => ({ ...prev, [deviceKey]: newVal }));
    setDeviceLoading(prev => ({ ...prev, [deviceKey]: true }));
    // If light was toggled, navigate to RoomDetail immediately
    if (deviceKey === 'light') {
      try {
        navigation.navigate('RoomDetail', { roomName: roomData.name, deviceId: DEVICE_ID, lightState: newVal });
      } catch (e) {
        console.warn('Navigation to RoomDetail failed:', e && e.message ? e.message : e);
      }
    }
    try {
      if (deviceKey === 'ac') {
        // Persist AC state locally (simulated A/C)
        try {
          const acKey = `ac_state:${roomData.name}`;
          await AsyncStorage.setItem(acKey, newVal ? 'true' : 'false');
          // No backend call for AC (local simulation)
        } catch (e) {
          console.warn('Failed to persist AC state:', e && e.message ? e.message : e);
          // rollback
          setDevices(prev => ({ ...prev, [deviceKey]: current }));
          Alert.alert('ข้อผิดพลาด', 'ไม่สามารถบันทึกสถานะ A/C ได้');
        }
      } else if (deviceKey === 'light') {
        // Immediate local override for Light so UI doesn't wait for DB
        try {
          const lightKey = `light_override:${roomData.name}`;
          await AsyncStorage.setItem(lightKey, newVal ? 'true' : 'false');
        } catch (e) {
          console.warn('Failed to persist light override:', e && e.message ? e.message : e);
        }

        // Fire-and-forget backend update (do not block UI).
        // After posting, call GET /api/commands to fetch the authoritative map
        // and reconcile UI + cache. If GET fails, fall back to updating local cache.
        (async () => {
          try {
            if (!DEVICE_ID) throw new Error('device_id missing; cannot post command to backend');
            const command = { device: deviceKey, action: newVal ? 'on' : 'off' };
            await postCommandForRoom(DEVICE_ID, roomData.name, command);
            // Try to fetch authoritative commands for this device
            try {
              const cmdsResp = await getCommands(DEVICE_ID);
              if (cmdsResp && cmdsResp.commands) {
                const cmds = cmdsResp.commands;
                const roomKey = roomData.name || '';
                const roomKeyLower = String(roomKey).toLowerCase();
                const resolvedFromCommands = {};
                for (const k of Object.keys(cmds)) {
                  const kn = String(k).toLowerCase();
                  const val = cmds[k];
                  if (kn === roomKeyLower || kn.includes(roomKeyLower) || kn.includes('light') || kn.includes('ac')) {
                    if (kn.includes('light') || kn === roomKeyLower) resolvedFromCommands.light = String(val).toLowerCase() === 'on' || val === true;
            if (kn.includes('light') || kn === roomKeyLower) resolvedFromCommands.light = String(val).toLowerCase() === 'on' || val === true;
                  }
                }
                if (Object.keys(resolvedFromCommands).length > 0) setDevices(prev => ({ ...prev, ...resolvedFromCommands }));
                // Cache fetched commands for faster subsequent loads
                try { await AsyncStorage.setItem(`cached_cmds_${DEVICE_ID}`, JSON.stringify(cmds)); } catch(e) { }
                // If there was a local override and the server confirms same state, clear override
                try {
                  const lightKey = `light_override:${roomData.name}`;
                  const localOverride = await AsyncStorage.getItem(lightKey);
                  if (localOverride !== null && typeof resolvedFromCommands.light !== 'undefined') {
                    const overrideBool = localOverride === 'true';
                    if (overrideBool === !!resolvedFromCommands.light) {
                      await AsyncStorage.removeItem(lightKey);
                    }
                  }
                } catch (e) { }
              } else {
                // No commands returned; update local cache optimistically
                try {
                  const cached = await AsyncStorage.getItem(`cached_cmds_${DEVICE_ID}`);
                  const obj = cached ? JSON.parse(cached) : {};
                  obj[roomData.name] = newVal ? 'on' : 'off';
                  await AsyncStorage.setItem(`cached_cmds_${DEVICE_ID}`, JSON.stringify(obj));
                } catch (e) { }
              }
            } catch (e) {
              // On getCommands failure, still update local cached value so next open reflects change
              try {
                const cached = await AsyncStorage.getItem(`cached_cmds_${DEVICE_ID}`);
                const obj = cached ? JSON.parse(cached) : {};
                obj[roomData.name] = newVal ? 'on' : 'off';
                await AsyncStorage.setItem(`cached_cmds_${DEVICE_ID}`, JSON.stringify(obj));
              } catch (e) { }
              console.warn('getCommands after post failed:', e && e.message ? e.message : e);
            }
          } catch (e) {
            console.warn('postCommandForRoom (background) failed:', e && e.message ? e.message : e);
          }
        })();
      } else {
        // Other devices: we currently only support Light via backend and AC locally.
        // For any other device, rollback and notify user.
        setDevices(prev => ({ ...prev, [deviceKey]: current }));
        Alert.alert('ข้อจำกัด', 'อุปกรณ์นี้ยังไม่รองรับการสั่งงานผ่านแอป');
      }
    } catch (err) {
      // rollback
      setDevices(prev => ({ ...prev, [deviceKey]: current }));
      Alert.alert('ข้อผิดพลาด', `ไม่สามารถสั่งอุปกรณ์ได้: ${err && err.message ? err.message : err}`);
    } finally {
      setDeviceLoading(prev => ({ ...prev, [deviceKey]: false }));
    }
  };


  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainerCentered}>
      <View style={styles.contentWrapper}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <MaterialIcons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{roomData.name}</Text>
          <TouchableOpacity style={styles.moreButton}>
            <MaterialIcons name="more-horiz" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.content}>
        {/* Room Image */}
        {roomData.image && (
          <View style={styles.imageContainer}>
            <Image source={roomData.image} style={styles.roomImage} />
          </View>
        )}

        {/* Environmental Stats (from DHT11) */}
        <View style={styles.statsContainer}>
          <View style={styles.statItem}>
            <MaterialIcons name="thermostat" size={20} color="#FF6B35" />
            <Text style={styles.statValue}>{environmentData.temperature}</Text>
          </View>

          <View style={styles.statItem}>
            <MaterialIcons name="opacity" size={20} color="#007AFF" />
            <Text style={styles.statValue}>{environmentData.humidity}</Text>
          </View>

          <View style={styles.statItem}>
            <Text style={styles.co2Label}>CO₂</Text>
            <Text style={styles.statValue}>{environmentData.co2}</Text>
          </View>
        </View>

        {/* Device Controls Grid */}
        <View style={styles.deviceGrid}>
          {deviceConfig.map((device) => (
            <View key={device.key} style={styles.deviceCard}>
              <View style={styles.deviceHeader}>
                <MaterialIcons 
                  name={device.icon} 
                  size={24} 
                  color={devices[device.key] ? '#fff' : '#666'} 
                />
                {deviceLoading[device.key] ? (
                  <ActivityIndicator size="small" color="#34C759" />
                ) : (
                  <Switch
                    value={!!devices[device.key]}
                    onValueChange={() => toggleDevice(device.key)}
                    trackColor={{ false: '#767577', true: '#34C759' }}
                    thumbColor={devices[device.key] ? '#fff' : '#f4f3f4'}
                    style={styles.deviceSwitch}
                  />
                )}
              </View>

              <View style={[
                styles.deviceIcon, 
                devices[device.key] ? styles.deviceActive : styles.deviceInactive
              ]}>
                <MaterialIcons 
                  name={device.icon} 
                  size={32} 
                  color={devices[device.key] ? '#fff' : '#999'} 
                />
              </View>

              <Text style={[
                styles.deviceName,
                devices[device.key] ? styles.deviceNameActive : styles.deviceNameInactive
              ]}>
                {device.name}
              </Text>
            </View>
          ))}
        </View>

        {/* Bottom Navigation Placeholder */}
        <View style={styles.bottomSpacer} />
      </ScrollView>
      </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  contentContainerCentered: {
    alignItems: 'stretch',
  },
  contentWrapper: {
    width: '100%',
    maxWidth: 1100,
    alignSelf: 'center',
    paddingHorizontal: spacing.md,
  },
  header: {
    ...commonStyles.spaceBetween,
    paddingTop: spacing.xxl + spacing.md,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    backgroundColor: colors.background,
  },
  backButton: {
    width: dimensions.iconButtonSize,
    height: dimensions.iconButtonSize,
    borderRadius: dimensions.iconButtonSize / 2,
    backgroundColor: colors.surfaceLight,
    ...commonStyles.center,
  },
  headerTitle: {
    ...typography.h5,
  },
  moreButton: {
    width: dimensions.iconButtonSize,
    height: dimensions.iconButtonSize,
    borderRadius: dimensions.iconButtonSize / 2,
    backgroundColor: colors.surfaceLight,
    ...commonStyles.center,
  },
  content: {
    flex: 1,
  },
  imageContainer: {
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 12,
    overflow: 'hidden',
  },
  roomImage: {
    width: '100%',
    height: 200,
    resizeMode: 'cover',
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: '#1C1C1E',
    marginHorizontal: 20,
    marginBottom: 30,
    paddingVertical: 15,
    borderRadius: 12,
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginTop: 5,
  },
  statLabel: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  co2Label: {
    fontSize: 14,
    color: '#34C759',
    fontWeight: '500',
  },
  deviceGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 20,
    justifyContent: 'space-between',
  },
  deviceCard: {
    width: '48%',
    backgroundColor: '#1C1C1E',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    alignItems: 'center',
  },
  deviceHeader: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  deviceSwitch: {
    transform: [{ scaleX: 0.8 }, { scaleY: 0.8 }],
  },
  deviceIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  deviceActive: {
    backgroundColor: '#34C759',
  },
  deviceInactive: {
    backgroundColor: '#2C2C2E',
  },
  deviceName: {
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
  },
  deviceNameActive: {
    color: '#fff',
  },
  deviceNameInactive: {
    color: '#999',
  },
  bottomSpacer: {
    height: 120,
  },
});