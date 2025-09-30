import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Image, Alert } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { Dimensions, Platform } from 'react-native';
import FrontDoorCard from '../components/FrontDoorCard';

// Local style tokens (per-file) - avoids using globalStyles
const { width: screenWidth, height: screenHeight } = Dimensions.get('window');
const wp = (p) => Math.round((p * screenWidth) / 100);
const hp = (p) => Math.round((p * screenHeight) / 100);
const spacing = { xs: 6, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 };
const dimensions = { cardMinHeight: 120, smallCardHeight: 70, roomImageSize: 100, borderRadius: 12, smallButtonHeight: 40 };
const colors = { background: '#0A0A0A', surface: '#1A1A1A', surfaceLight: '#2A2A2A', textPrimary: '#FFFFFF', textSecondary: '#B0B0B0', primary: '#00D4FF', success: '#00FF88', inactive: '#666666', border: '#333333', error: '#FF6B6B', online: '#00FF88', offline: '#FF6B6B' };
const typography = {
  h2: { fontSize: 22, fontWeight: '700', color: colors.textPrimary },
  h4: { fontSize: 18, fontWeight: '600', color: colors.textPrimary },
  h6: { fontSize: 16, fontWeight: '600', color: colors.textPrimary },
  body1: { fontSize: 16, color: colors.textPrimary },
  body2: { fontSize: 14, color: colors.textSecondary },
  body3: { fontSize: 12, color: colors.textSecondary },
  caption: { fontSize: 12, color: colors.textSecondary },
  buttonSmall: { fontSize: 14, color: colors.textPrimary },
};
const shadows = { medium: Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 8 }, android: { elevation: 4 } }) };
const commonStyles = {
  container: { flex: 1, backgroundColor: colors.background, paddingHorizontal: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center' },
  spaceBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: colors.surface, borderRadius: dimensions.borderRadius, padding: spacing.md, marginBottom: spacing.md, borderWidth: 1, borderColor: colors.border, ...(shadows.medium || {}) },
  button: { backgroundColor: colors.primary, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
};
// ResponsiveContainer removed - use ScrollView + centered wrapper

// Candidate hosts (try in order) - mirrors services/api.js defaults
const CANDIDATE_HOSTS = [
  'http://192.168.1.198:5000',
  'http://10.0.2.2:5000',
  'http://10.0.3.2:5000',
  'http://localhost:5000',
];

// small helper to try multiple hosts with timeout
async function tryFetchFromHosts(path, options = {}, perHostTimeout = 3000) {
  let lastError = null;
  for (const host of CANDIDATE_HOSTS) {
    const url = `${host}${path}`;
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), perHostTimeout);
    try {
      const resp = await fetch(url, { ...options, signal: controller.signal });
      clearTimeout(id);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = await resp.json();
      console.log(`✅ Successful backend: ${url}`);
      return { json, host };
    } catch (err) {
      clearTimeout(id);
      console.warn(`Backend ${url} failed:`, err && err.message ? err.message : err);
      lastError = err;
      // small backoff
      await new Promise((r) => setTimeout(r, 120));
      continue;
    }
  }
  throw lastError || new Error('No hosts available');
}

export default function DevicesScreen({ navigation }) {
  const [activeFilter, setActiveFilter] = useState('All');
  const [rooms, setRooms] = useState([]);
  const [devices, setDevices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isConnectedToServer, setIsConnectedToServer] = useState(false);
  const [sensorData, setSensorData] = useState({});

  const filters = ['All', 'Active', 'Favorites', 'Inactive', 'Needs setup'];

  // Fetch rooms from backend and format exactly the three desired rooms
  const fetchRoomsData = async () => {
    try {
      const { json: roomsData, host } = await tryFetchFromHosts('/api/rooms', {}, 3000);

      // แสดงเฉพาะ 3 ห้องที่กำหนด (เรียงลำดับ): Living room, Kitchen, Bedroom
      const desiredRooms = ['Living room', 'Kitchen', 'Bedroom'];
      const findRoom = (name) => (Array.isArray(roomsData) ? roomsData.find(r => String(r.room).toLowerCase() === String(name).toLowerCase()) : undefined);

      const formattedRooms = desiredRooms.map((roomName) => {
        const room = findRoom(roomName) || {};
        let image = null;
        if (roomName === 'Living room') image = require('../assets/Living Room.avif');
        if (roomName === 'Kitchen') image = require('../assets/Kitchen.jpg');
        if (roomName === 'Bedroom') image = require('../assets/Bedroom.jpg');

        const status = (room.lightStatus === 'on' || room.doorStatus === 'open') ? 'active' : (room.status || 'inactive');

        return {
          name: roomName,
          deviceId: room && (room.deviceId || room.device_id) ? (room.deviceId || room.device_id) : null,
          devices: room.deviceCount || 0,
          image,
          temp: typeof room.temp === 'number' ? `${room.temp}°C` : (room.temp ? String(room.temp) : 'N/A'),
          humidity: typeof room.humidity === 'number' ? `${room.humidity}%` : (room.humidity ? String(room.humidity) : 'N/A'),
          status,
          lastUpdate: room.lastUpdate || null,
        };
      });

      setRooms(formattedRooms);
      setIsConnectedToServer(true);
      console.log(`✅ ดึงข้อมูลห้องจากเซิร์ฟเวอร์สำเร็จ (${host}) (แสดงแค่ 3 ห้อง)`);
    } catch (error) {
      console.log('เซิร์ฟเวอร์ห้องออฟไลน์:', error && error.message ? error.message : error);
      setRooms([]);
      setIsConnectedToServer(false);
    }
  };

  // Fetch sensor data for Front Door
  const fetchSensorData = async () => {
    try {
      // Mock sensor data - replace with actual API call
      const mockSensorData = {
        ultrasonic: Math.floor(Math.random() * 100) + 10, // 10-110 cm
        tcrt5000: Math.random() > 0.5 ? 1 : 0, // 0 or 1
        timestamp: new Date().toISOString()
      };
      setSensorData(mockSensorData);
    } catch (error) {
      console.log('Error fetching sensor data:', error);
      setSensorData({});
    }
  };

  // When the screen is focused, refresh rooms and devices
  useFocusEffect(
    React.useCallback(() => {
      setLoading(true);
      // kick off all fetches; fetchDevicesData sets loading false when done
      fetchRoomsData();
      fetchDevicesData();
      fetchSensorData();
      return () => {};
    }, [])
  );

  const fetchDevicesData = async () => {
    try {
      const { json: devicesData, host } = await tryFetchFromHosts('/api/devices', {}, 3000);
      setDevices(devicesData);
      setIsConnectedToServer(true);
      console.log(`✅ ดึงข้อมูลอุปกรณ์จากเซิร์ฟเวอร์สำเร็จ (${host})`);
    } catch (error) {
      console.log('เซิร์ฟเวอร์อุปกรณ์ออฟไลน์:', error && error.message ? error.message : error);
      setDevices([]);
    } finally {
      setLoading(false);
    }
  };

  const navigateToRoom = (roomData) => {
    navigation.navigate('RoomControl', { roomData });
  };

  const navigateToManage = () => {
    navigation.navigate('ManageDevices');
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainerCentered}>
      <View style={styles.contentWrapper}>
      <View style={styles.header}>
        <Text style={styles.title}>Devices</Text>
        <View style={styles.connectionStatus}>
          <View style={[styles.statusIndicator, isConnectedToServer ? styles.online : styles.offline]} />
          <Text style={styles.statusText}>
            {isConnectedToServer ? 'ออนไลน์' : 'ออฟไลน์'}
          </Text>
        </View>
      </View>

      {/* Filter Buttons */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterContainer}>
        {filters.map((filter) => (
          <TouchableOpacity
            key={filter}
            style={[styles.filterButton, activeFilter === filter && styles.activeFilter]}
            onPress={() => setActiveFilter(filter)}
          >
            <Text style={[styles.filterText, activeFilter === filter && styles.activeFilterText]}>
              {filter}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Connection Status Info */}
      {!isConnectedToServer && (
        <View style={styles.offlineNotice}>
          <MaterialIcons name="wifi-off" size={16} color="#FF6B6B" />
          <Text style={styles.offlineText}>เซิร์ฟเวอร์ออฟไลน์ - ไม่มีข้อมูลแสดง</Text>
        </View>
      )}

      {/* Front Door Section */}
      <Text style={styles.sectionTitle}>Front Door Sensors</Text>
      <FrontDoorCard 
        sensorData={sensorData}
        onNavigateToDetail={() => {/* Already in device screen */}}
      />

      {/* Rooms Section */}
      <Text style={styles.sectionTitle}>Rooms</Text>
      <View style={styles.roomsContainer}>
        {loading ? (
          <Text style={styles.loadingText}>กำลังโหลดข้อมูล...</Text>
        ) : !isConnectedToServer ? (
          <View style={styles.noDataContainer}>
            <MaterialIcons name="wifi-off" size={48} color="#888" />
            <Text style={styles.noDataText}>ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้</Text>
            <Text style={styles.noDataSubtext}>กรุณาตรวจสอบการเชื่อมต่อและลองใหม่</Text>
          </View>
        ) : rooms.length === 0 ? (
          <View style={styles.noDataContainer}>
            <MaterialIcons name="home" size={48} color="#888" />
            <Text style={styles.noDataText}>ไม่พบข้อมูลห้อง</Text>
            <Text style={styles.noDataSubtext}>ยังไม่มีห้องที่ถูกเพิ่มในระบบ</Text>
          </View>
        ) : (
          rooms.map((room) => (
            <TouchableOpacity
              key={room.name}
              style={styles.roomCard}
              onPress={() => navigateToRoom(room)}
            >
              {room.image && (
                <Image source={room.image} style={styles.roomImage} />
              )}
              <View style={styles.roomInfo}>
                <View style={styles.roomHeader}>
                  <Text style={styles.roomText}>{room.name}</Text>
                  <View style={[styles.statusDot, room.status === 'active' ? styles.activeDot : styles.inactiveDot]} />
                </View>
                <Text style={styles.deviceCount}>{room.devices} devices</Text>
                <View style={styles.roomDetails}>
                  <Text style={styles.roomTemp}>{room.temp}</Text>
                  {room.humidity && <Text style={styles.roomHumidity}>💧 {room.humidity}</Text>}
                </View>
                {room.lastUpdate && (
                  <Text style={styles.lastUpdate}>
                    อัพเดท: {new Date(room.lastUpdate).toLocaleTimeString('th-TH')}
                  </Text>
                )}
              </View>
              <MaterialIcons name="chevron-right" size={24} color="#555555" />
            </TouchableOpacity>
          ))
        )}
      </View>

      {/* Connected Devices Section */}
      <Text style={styles.sectionTitle}>Connected Devices</Text>
      <View style={styles.devicesContainer}>
        {!isConnectedToServer ? (
          <View style={styles.noDataContainer}>
            <MaterialIcons name="router" size={48} color="#888" />
            <Text style={styles.noDataText}>ไม่สามารถโหลดข้อมูลอุปกรณ์ได้</Text>
            <Text style={styles.noDataSubtext}>เซิร์ฟเวอร์ออฟไลน์อยู่</Text>
          </View>
        ) : devices.length === 0 ? (
          <View style={styles.noDataContainer}>
            <MaterialIcons name="devices" size={48} color="#888" />
            <Text style={styles.noDataText}>ไม่พบอุปกรณ์</Text>
            <Text style={styles.noDataSubtext}>ยังไม่มีอุปกรณ์ที่เชื่อมต่อ</Text>
          </View>
        ) : (
          devices.map((device, index) => (
              <View key={device.deviceId} style={styles.deviceCard}>
                <MaterialIcons name="router" size={28} color="#00D4FF" />
                <View style={styles.deviceInfo}>
                  <Text style={styles.deviceName}>{device.deviceId}</Text>
                  <Text style={styles.deviceRooms}>
                    ห้อง: {device.rooms.join(', ')}
                  </Text>
                  {device.lastCommand && (
                    <Text style={styles.deviceStatus}>
                      สถานะ: {JSON.stringify(device.lastCommand)}
                    </Text>
                  )}
                </View>
                <View style={[styles.statusDot, styles.connectedDot]} />
              </View>
            ))
        )}
      </View>

      {/* Action Buttons */}
      <View style={styles.actionContainer}>
        <TouchableOpacity style={styles.actionButton} onPress={() => navigation.navigate('AddDevice')}>
          <MaterialIcons name="add" size={28} color="#00D4FF" />
          <Text style={styles.actionText}>Add new</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.actionButton} onPress={navigateToManage}>
          <MaterialIcons name="settings" size={28} color="#00D4FF" />
          <Text style={styles.actionText}>Manage</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionButton} onPress={() => {
          setLoading(true);
          fetchRoomsData();
          fetchDevicesData();
        }}>
          <MaterialIcons name="refresh" size={28} color="#00D4FF" />
          <Text style={styles.actionText}>Refresh</Text>
        </TouchableOpacity>
      </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    ...commonStyles.container,
    paddingTop: spacing.xl,
  },
  contentContainerCentered: {
    // Stretch children horizontally instead of centering them to avoid narrow cards on web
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
    marginBottom: spacing.lg,
    paddingTop: spacing.md,
  },
  title: {
    ...typography.h2,
  },
  connectionStatus: {
    ...commonStyles.row,
  },
  statusIndicator: {
    width: wp(2.5),
    height: wp(2.5),
    borderRadius: wp(1.25),
    marginRight: spacing.xs,
  },
  online: {
    backgroundColor: colors.online,
  },
  offline: {
    backgroundColor: colors.offline,
  },
  statusText: {
    ...typography.caption,
  },
  offlineNotice: {
    ...commonStyles.row,
    backgroundColor: colors.surfaceLight,
    padding: spacing.md,
    borderRadius: dimensions.borderRadius,
    marginBottom: spacing.md,
    borderLeftWidth: 3,
    borderLeftColor: colors.error,
  },
  offlineText: {
    ...typography.caption,
    color: colors.error,
    marginLeft: spacing.xs,
  },
  filterContainer: {
    marginBottom: spacing.lg,
  },
  filterButton: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: wp(6),
    marginRight: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: dimensions.smallButtonHeight,
    justifyContent: 'center',
  },
  activeFilter: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterText: {
    ...typography.buttonSmall,
    color: colors.textSecondary,
  },
  activeFilterText: {
    color: colors.background,
  },
  sectionTitle: {
    ...typography.h4,
    marginBottom: spacing.md,
  },
  roomsContainer: {
    marginBottom: spacing.lg,
  },
  roomCard: {
    ...commonStyles.card,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: dimensions.cardMinHeight,
  },
  roomImage: {
    width: dimensions.roomImageSize,
    height: dimensions.roomImageSize,
    borderRadius: dimensions.borderRadius,
    marginRight: spacing.md,
  },
  roomInfo: {
    flex: 1,
  },
  roomHeader: {
    ...commonStyles.row,
    marginBottom: spacing.xs,
  },
  roomText: {
    ...typography.h6,
    marginRight: spacing.xs,
  },
  statusDot: {
    width: wp(2.5),
    height: wp(2.5),
    borderRadius: wp(1.25),
  },
  activeDot: {
    backgroundColor: colors.success,
  },
  inactiveDot: {
    backgroundColor: colors.inactive,
  },
  deviceCount: {
    ...typography.caption,
    marginBottom: spacing.xs,
  },
  roomDetails: {
    ...commonStyles.row,
    marginBottom: spacing.xs,
  },
  roomTemp: {
    ...typography.body2,
    color: colors.primary,
    fontWeight: '600',
    marginRight: spacing.sm,
  },
  roomHumidity: {
    ...typography.body3,
    color: colors.success,
    fontWeight: '500',
  },
  lastUpdate: {
    ...typography.caption,
    fontStyle: 'italic',
  },
  loadingText: {
    ...typography.body1,
    color: colors.textSecondary,
    textAlign: 'center',
    marginVertical: spacing.xl,
  },
  noDataContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.lg,
  },
  noDataText: {
    ...typography.h6,
    color: colors.textSecondary,
    marginTop: spacing.md,
    textAlign: 'center',
  },
  noDataSubtext: {
    ...typography.body2,
    color: colors.textTertiary,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  devicesContainer: {
    marginBottom: spacing.lg,
  },
  deviceCard: {
    ...commonStyles.row,
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: dimensions.borderRadius,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: dimensions.smallCardHeight,
  },
  deviceInfo: {
    flex: 1,
    marginLeft: spacing.md,
  },
  deviceName: {
    ...typography.h6,
    marginBottom: spacing.xs,
  },
  deviceRooms: {
    ...typography.caption,
    marginBottom: spacing.xs / 2,
  },
  deviceStatus: {
    ...typography.caption,
    color: colors.success,
  },
  connectedDot: {
    backgroundColor: colors.success,
  },
  actionContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: spacing.lg,
    paddingHorizontal: spacing.md,
  },
  actionButton: {
    ...commonStyles.button,
    ...commonStyles.row,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginHorizontal: spacing.xs,
    flex: 1,
    maxWidth: wp(28),
  },
  actionText: {
    ...typography.buttonSmall,
    color: colors.primary,
    marginLeft: spacing.xs,
  },
});