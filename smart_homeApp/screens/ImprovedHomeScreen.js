import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert, useWindowDimensions, Platform, Image } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import DoorControlCard from '../components/DoorControlCard';
import FrontDoorCard from '../components/FrontDoorCard';
import { postCommandForRoom, fetchSensorData } from '../services/api';

// Import responsive design system
import {
  getDeviceType,
  getSimpleDeviceType,
  getResponsiveStyles,
  getResponsivePadding,
  getResponsiveSpacing,
  getDimensions,
  getControlColumns,
  getRoomColumns,
  fontScale,
  wp,
  colors,
  typography,
  spacing,
  shadows,
  BREAKPOINTS
} from '../styles/globalStyles';

// Common styles helper
const commonStyles = {
  row: { flexDirection: 'row', alignItems: 'center' },
  spaceBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' }
};

export default function ImprovedHomeScreen({ navigation }) {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const [currentTime, setCurrentTime] = useState(new Date());
  const [location, setLocation] = useState('Bangkok, Thailand');
  const [doorStatus, setDoorStatus] = useState('unknown');
  const [doorLoading, setDoorLoading] = useState(false);
  const [lastDoorUpdate, setLastDoorUpdate] = useState(null);
  const [sensorData, setSensorData] = useState(null);
  const [selectedMode, setSelectedMode] = useState(null);
  
  // Responsive design calculations
  const deviceType = getDeviceType(windowWidth);
  const simpleDeviceType = getSimpleDeviceType(windowWidth);
  const responsiveStyles = getResponsiveStyles(windowWidth);
  const responsivePadding = getResponsivePadding(windowWidth);
  const responsiveDimensions = getDimensions(windowWidth);
  const controlColumns = getControlColumns(windowWidth);
  const roomColumns = getRoomColumns(windowWidth);
  
  // Create dynamic styles using responsive dimensions
  const styles = getStyles(responsiveDimensions);
  
  // Device type flags for backwards compatibility
  const isLarge = simpleDeviceType === 'desktop';
  const isMedium = simpleDeviceType === 'tablet';
  const isSmall = deviceType === 'small' || windowWidth < 600;
  const isVerySmall = deviceType === 'small';

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000); // อัพเดททุกวินาที

    // ตรวจสอบและขอ location permission (จำลองข้อมูล)
    // ในการใช้งานจริงจะใช้ Expo Location API
    setLocation('Bangkok, Thailand');

    // Load initial sensor data and door status
    loadSensorData();
    loadSelectedMode();

    // Set up aggressive polling for sensor data updates every 5 seconds for real-time updates
    const sensorTimer = setInterval(() => {
      loadSensorData();
    }, 5000);

    return () => {
      clearInterval(timer);
      clearInterval(sensorTimer);
    };
  }, []);

  // Load selected mode from AsyncStorage
  const loadSelectedMode = async () => {
    try {
      const saved = await AsyncStorage.getItem('selectedMode');
      if (saved) {
        setSelectedMode(JSON.parse(saved));
      }
    } catch (error) {
      console.log('Error loading selected mode:', error);
    }
  };

  // Reload selected mode when screen comes into focus
  useFocusEffect(
    React.useCallback(() => {
      loadSelectedMode();
    }, [])
  );

  const loadSensorData = async () => {
    try {
      const data = await fetchSensorData();
      setSensorData(data);
      
      // Check door status from Door/Object sensor data
      const doorData = data?.sensors?.['Door/Object'];
      if (doorData && typeof doorData.door_open === 'boolean') {
        const newStatus = doorData.door_open ? 'open' : 'close';
        setDoorStatus(newStatus);
        setLastDoorUpdate(data.ts || new Date().toISOString());
        console.log('Sensor data updated door status to:', newStatus);
      }
      
      // Also check commands directly from backend (commands take priority over sensor data)
      try {
        const { getCommands } = await import('../services/api');
        const commandData = await getCommands('esp32-01');
        if (commandData && commandData.commands && commandData.commands.FrontDoor) {
          const cmdStatus = commandData.commands.FrontDoor;
          console.log('Backend command status for FrontDoor:', cmdStatus);
          
          // Handle different command statuses with priority
          if (cmdStatus === 'stop' || cmdStatus === 'halt' || cmdStatus === 'emergency') {
            // Stop command has highest priority - override any sensor data
            setDoorStatus('stopped');
            console.log('Command data: Door is STOPPED (emergency stop active)');
            return; // Don't let sensor data override this
          } else if (cmdStatus === 'open' || cmdStatus === 'close') {
            setDoorStatus(cmdStatus);
            console.log('Command data updated door status to:', cmdStatus);
            return; // Don't let sensor data override this
          }
        }
      } catch (cmdError) {
        console.warn('Failed to load command data:', cmdError);
      }
    } catch (error) {
      console.warn('Failed to load sensor data:', error);
    }
  };

  // Helper: find sensor entry for a room name (case-insensitive keys)
  const findSensorForRoom = (roomName) => {
    if (!sensorData || !sensorData.sensors) return null;
    const keys = Object.keys(sensorData.sensors || {});
    const foundKey = keys.find(k => String(k).toLowerCase() === String(roomName).toLowerCase());
    if (foundKey) return sensorData.sensors[foundKey];
    // try contains match (e.g., 'living room' vs 'Living Room')
    const containsKey = keys.find(k => String(k).toLowerCase().includes(String(roomName).toLowerCase()));
    if (containsKey) return sensorData.sensors[containsKey];
    return null;
  };

  const handleDoorCommand = async (action) => {
    const deviceId = 'esp32-01'; // Match the device ID in main.py
    const room = 'FrontDoor'; // Match the room name expected by ESP32
    
    console.log('handleDoorCommand: Starting with action:', action, 'deviceId:', deviceId, 'room:', room);
    setDoorLoading(true);
    
    // Provide immediate UI feedback before API call
    if (action === 'stop') {
      setDoorStatus('stopped');
    } else {
      setDoorStatus(action === 'open' ? 'open' : 'close');
    }
    setLastDoorUpdate(new Date().toISOString());
    
    // Fire-and-forget API call for ultra-fast response
    postCommandForRoom(deviceId, room, action)
      .then((resp) => {
        console.log('handleDoorCommand: postCommandForRoom completed with response:', resp);
        // API successful - no need to refresh since UI already updated optimistically
      })
      .catch((error) => {
        console.error('handleDoorCommand: API call failed, but UI already updated:', error);
        // Revert UI on failure after short delay
        setTimeout(() => {
          loadSensorData();
        }, 500);
      });
    
    // Immediate success feedback
    let message = '';
    if (action === 'stop') {
      message = 'ประตูหยุดทำงานแล้ว (Emergency Stop)';
    } else {
      message = `ประตู${action === 'open' ? 'เปิด' : 'ปิด'}แล้ว`;
    }
    
    Alert.alert(
      action === 'stop' ? 'หยุดฉุกเฉิน' : 'สำเร็จ',
      message,
      [{ text: 'ตกลง' }]
    );
    
    // Quick loading state reset
    setTimeout(() => {
      setDoorLoading(false);
    }, 200);
    
    return; // Exit early - no need for try/catch block
    
    try {
      // Send command to backend
      const payload = { device_id: deviceId, room, command: action };
      console.log('handleDoorCommand: Sending door command payload:', payload);
      
      console.log('handleDoorCommand: About to call postCommandForRoom...');
      const resp = await postCommandForRoom(deviceId, room, action);
      console.log('handleDoorCommand: postCommandForRoom completed with response:', resp);
      
      // Update UI immediately based on command sent
      if (resp && resp.success) {
        if (action === 'stop') {
          // For stop command, set status to stopped and show immediate feedback
          setDoorStatus('stopped');
          console.log('Door emergency stopped - status set to stopped');
        } else {
          setDoorStatus(action === 'open' ? 'open' : 'close');
          console.log('Door status updated to:', action);
        }
        setLastDoorUpdate(new Date().toISOString());
      }
      
      // Show success message
      let message = '';
      if (action === 'stop') {
        message = 'ประตูหยุดทำงานแล้ว (Emergency Stop)';
      } else {
        message = `ประตู${action === 'open' ? 'เปิด' : 'ปิด'}แล้ว`;
      }
      
      Alert.alert(
        action === 'stop' ? 'หยุดฉุกเฉิน' : 'สำเร็จ',
        message,
        [{ text: 'ตกลง' }]
      );
      
      // Reload sensor data after ultra-short delay
      setTimeout(() => {
        loadSensorData();
      }, 100);
      
    } catch (error) {
      console.error('handleDoorCommand: Failed to send door command. Error details:', {
        message: error && error.message,
        stack: error && error.stack,
        fullError: error
      });
      Alert.alert(
        'เกิดข้อผิดพลาด',
        `ไม่สามารถส่งคำสั่งได้: ${error && error.message ? error.message : 'Unknown error'}\n\nกรุณาตรวจสอบการเชื่อมต่อและลองใหม่`,
        [{ text: 'ตกลง' }]
      );
    } finally {
      console.log('handleDoorCommand: Finished, setting doorLoading to false');
      setDoorLoading(false);
    }
  };

  const formatDate = (date) => {
    const options = { 
      weekday: 'long', 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric',
      timeZone: 'Asia/Bangkok'
    };
    return date.toLocaleDateString('th-TH', options);
  };

  const formatTime = (date) => {
    const options = { 
      hour: '2-digit', 
      minute: '2-digit',
      timeZone: 'Asia/Bangkok'
    };
    return date.toLocaleTimeString('th-TH', options);
  };

  const getHomeStatus = () => {
    const hour = currentTime.getHours();
    if (hour >= 22 || hour < 6) {
      return { status: 'โหมดกลางคืน', color: '#6B73FF', icon: 'nightlight-round' };
    } else if (hour >= 6 && hour < 9) {
      return { status: 'โหมดเช้า', color: '#FF9500', icon: 'wb-sunny' };
    } else if (hour >= 17 && hour < 22) {
      return { status: 'โหมดเย็น', color: '#34C759', icon: 'home' };
    } else {
      return { status: 'โหมดปกติ', color: '#007AFF', icon: 'home' };
    }
  };

  const getGreeting = () => {
    const hour = currentTime.getHours();
    
    if (hour >= 5 && hour < 12) {
      return 'สวัสดีตอนเช้า'; // Good Morning
    } else if (hour >= 12 && hour < 16) {
      return 'สวัสดีตอนบ่าย'; // Good Afternoon
    } else if (hour >= 16 && hour < 20) {
      return 'สวัสดีตอนเย็น'; // Good Evening
    } else {
      return 'สวัสดีตอนค่ำ'; // Good Night
    }
  };

  const getGreetingMessage = () => {
    const hour = currentTime.getHours();
    const messages = {
      morning: [
        'ยินดีต้อนรับสู่บ้านของคุณ',
        'เริ่มต้นวันใหม่ที่สดใส',
        'หวังว่าคุณจะมีวันที่ดี',
        'บ้านพร้อมต้อนรับคุณแล้ว'
      ],
      afternoon: [
        'ยินดีต้อนรับกลับบ้าน',
        'หวังว่าคุณมีช่วงบ่ายที่ดี',
        'บ้านของคุณพร้อมแล้ว',
        'ระบบบ้านทำงานปกติดี'
      ],
      evening: [
        'ยินดีต้อนรับกลับบ้าน',
        'หวังว่าคุณมีวันที่ดี',
        'เวลาพักผ่อนแล้ว',
        'บ้านพร้อมให้การพักผ่อน'
      ],
      night: [
        'ยินดีต้อนรับกลับบ้าน',
        'ราตรีสวัสดิ์',
        'เวลาพักผ่อนแล้ว',
        'บ้านปลอดภัยดี'
      ]
    };

    let timeMessages;
    if (hour >= 5 && hour < 12) {
      timeMessages = messages.morning;
    } else if (hour >= 12 && hour < 16) {
      timeMessages = messages.afternoon;
    } else if (hour >= 16 && hour < 20) {
      timeMessages = messages.evening;
    } else {
      timeMessages = messages.night;
    }

    // สุ่มเลือกข้อความ
    const randomIndex = Math.floor(Math.random() * timeMessages.length);
    return timeMessages[randomIndex];
  };
  return (
    <ScrollView 
      style={[styles.container, responsiveStyles.safeArea]} 
      contentContainerStyle={[
        styles.contentContainer, 
        isLarge && styles.contentContainerCentered,
        { paddingBottom: getResponsiveSpacing('xxxl', windowWidth) }
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View style={[
        styles.contentWrapper, 
        responsiveStyles.container,
        isLarge && styles.contentWrapperFixed
      ]}>
      <View style={[styles.header, isLarge && styles.headerLarge]}>
        <View style={styles.headerLeft}>
          <View style={styles.greetingContainer}>
            <MaterialIcons name="access-time" size={24} color={colors.primary} style={styles.timeIcon} />
            <View>
              <Text style={styles.greeting}>{getGreeting()}</Text>
              <Text style={styles.subGreeting}>{location}</Text>
            </View>
          </View>
        </View>
        <TouchableOpacity style={styles.profileButton} onPress={() => navigation.navigate('Profile')}>
          <MaterialIcons name="person" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
  </View>

      <View style={[
        styles.statusBar,
        styles.sectionBox,
        windowWidth < 360 && styles.statusBarSmall
      ]}>
        <View style={styles.statusBarItem}>
          <MaterialIcons 
            name="thermostat" 
            size={windowWidth < 360 ? 16 : 20} 
            color={colors.primary} 
          />
          <Text style={[
            styles.statusBarText,
            windowWidth < 360 && styles.statusBarTextSmall
          ]}>22°C</Text>
        </View>
        <View style={styles.statusBarItem}>
          <MaterialIcons 
            name="water-drop" 
            size={windowWidth < 360 ? 16 : 20} 
            color={colors.success} 
          />
          <Text style={[
            styles.statusBarText,
            windowWidth < 360 && styles.statusBarTextSmall
          ]}>{windowWidth < 360 ? '65%' : '65% Humidity'}</Text>
        </View>
        <View style={styles.statusBarItem}>
          <MaterialIcons 
            name="wifi" 
            size={windowWidth < 360 ? 16 : 20} 
            color={colors.primary} 
          />
          <Text style={[
            styles.statusBarText,
            windowWidth < 360 && styles.statusBarTextSmall
          ]}>{windowWidth < 360 ? 'Online' : 'Home Online'}</Text>
        </View>
      </View>

      {/* Door Control Section */}
      <Text style={[
        styles.sectionTitle,
        { paddingHorizontal: responsivePadding }
      ]}>Door Control</Text>
      <View style={{ paddingHorizontal: responsivePadding }}>
        <DoorControlCard 
          onDoorCommand={handleDoorCommand}
          isLoading={doorLoading}
          doorStatus={doorStatus}
          lastUpdated={lastDoorUpdate}
        />
      </View>

      {/* Front Door Sensors */}
      <Text style={[
        styles.sectionTitle, 
        isLarge && styles.sectionTitleDesktop,
        { paddingHorizontal: responsivePadding }
      ]}>Front Door Sensors</Text>
      
      <View style={{ paddingHorizontal: responsivePadding }}>
        <FrontDoorCard 
          sensorData={sensorData}
          onNavigateToDetail={() => navigation.navigate('Devices')}
        />
      </View>

      <Text style={[
        styles.sectionTitle, 
        isLarge && styles.sectionTitleDesktop,
        { paddingHorizontal: responsivePadding }
      ]}>Home Controls</Text>
      
      <View style={[
        styles.homeControlsGrid, 
        responsiveStyles.controlGrid,
        { paddingHorizontal: responsivePadding }
      ]}>
        {/* Main Home Card - เสมอเต็มความกว้าง */}
        <View style={[
          styles.homeControlCard, 
          styles.mainHomeCard,
          responsiveStyles.mainCard,
          isMedium && styles.mainHomeCardTablet,
          isLarge && styles.mainHomeCardDesktop
        ]}>
          <View style={styles.controlCardContent}>
            <MaterialIcons 
              name="home" 
              size={isVerySmall ? 24 : isSmall ? 28 : isMedium ? 36 : isLarge ? 40 : 32} 
              color={colors.primary} 
            />
            <Text style={[
              styles.controlTitle, 
              styles.mainControlTitle,
              isLarge && styles.mainControlTitleDesktop,
              { fontSize: fontScale(isVerySmall ? 14 : isSmall ? 16 : 18) }
            ]}>My Home</Text>
            <Text style={[
              styles.controlSubtitle, 
              isLarge && styles.controlSubtitleDesktop,
              { fontSize: fontScale(isVerySmall ? 10 : isSmall ? 12 : 14) }
            ]}>152 KW/h</Text>
          </View>
        </View>

        {/* Control Cards Grid - responsive layout */}
        {[
          { icon: 'add', title: 'Add Device', navigate: 'AddDevice' },
          { icon: 'meeting-room', title: 'Add Room', navigate: 'ManageDevices' }
        ].map((item, index) => {
          const cardWidth = controlColumns === 2 ? `${100/2 - 2}%` : 
                          controlColumns === 3 ? `${100/3 - 2}%` : 
                          controlColumns === 4 ? `${100/4 - 2}%` : '100%';
          return (
            <TouchableOpacity
              key={index}
              style={[
                styles.homeControlCard, 
                styles.normalCard,
                responsiveStyles.controlCard,
                { width: cardWidth },
                isMedium && styles.normalCardTablet,
                isLarge && styles.normalCardDesktop
              ]}
              onPress={() => {
                if (item.navigate) {
                  navigation.navigate(item.navigate);
                }
              }}
            >
              <View style={styles.controlCardContent}>
                <MaterialIcons 
                  name={item.icon} 
                  size={isVerySmall ? 18 : isSmall ? 20 : isMedium ? 28 : isLarge ? 32 : 24} 
                  color={colors.primary} 
                />
                <Text style={[
                  styles.controlTitle, 
                  styles.normalControlTitle,
                  isLarge && styles.normalControlTitleDesktop,
                  { fontSize: fontScale(isVerySmall ? 9 : isSmall ? 11 : 13) }
                ]}>{item.title}</Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={[styles.scenesSection, { paddingHorizontal: responsivePadding }]}>
        <Text style={[
          styles.sectionTitle, 
          isLarge && styles.sectionTitleDesktop
        ]}>Scenes</Text>
        <TouchableOpacity 
          style={styles.sceneIndicator}
          onPress={() => navigation.navigate('Scenes')}
        >
          <View style={[
            styles.sceneActive, 
            { backgroundColor: selectedMode ? selectedMode.color || colors.primary : colors.textSecondary }
          ]}>
            {selectedMode && (
              <MaterialIcons 
                name={selectedMode.icon === 'scene' ? 'auto-awesome' : selectedMode.icon} 
                size={12} 
                color={colors.background} 
              />
            )}
          </View>
          <Text style={[
            styles.sceneText,
            { fontSize: fontScale(isVerySmall ? 12 : 14) }
          ]}>
            {selectedMode ? selectedMode.name : 'Tap to Select Mode'}
          </Text>
        </TouchableOpacity>
      </View>

      <Text style={[
        styles.sectionTitle, 
        isLarge && styles.sectionTitleDesktop,
        { paddingHorizontal: responsivePadding }
      ]}>Rooms</Text>
      
      <View style={[
        styles.favoriteSection, 
        responsiveStyles.roomGrid,
        { 
          paddingHorizontal: responsivePadding,
          justifyContent: roomColumns === 1 ? 'center' : 'space-between'
        }
      ]}>
        {[
          { name: 'Living room', image: require('../assets/Living Room.avif') },
          { name: 'Kitchen', image: require('../assets/Kitchen.jpg') },
          { name: 'Bedroom', image: require('../assets/Bedroom.jpg') },
        ].map((room) => {
          const sensor = findSensorForRoom(room.name);
          const temp = (sensor && typeof sensor.temp === 'number') ? `${Math.round(sensor.temp)}°C` : 'N/A';
          const hum = (sensor && typeof sensor.hum === 'number') ? `${Math.round(sensor.hum)}%` : 'N/A';
          
          const roomWidth = roomColumns === 1 ? '100%' : 
                          roomColumns === 2 ? `${100/2 - 2}%` : 
                          roomColumns === 3 ? `${100/3 - 2}%` : 
                          roomColumns === 4 ? `${100/4 - 2}%` : '100%';
          
          return (
            <TouchableOpacity 
              key={room.name} 
              style={[
                styles.favoriteCard,
                styles.favoriteRoomCard,
                responsiveStyles.roomCard,
                { width: roomWidth }
              ]} 
              onPress={() => navigation.navigate('Devices', { 
                screen: 'RoomDetail', 
                params: { roomName: room.name } 
              })}
            >
              <Image 
                source={room.image} 
                style={[
                  styles.roomThumbnail, 
                  isLarge && styles.roomThumbnailLarge,
                  { height: responsiveDimensions.roomImageSize }
                ]} 
                resizeMode="cover" 
              />
              <Text style={[
                styles.favoriteText,
                { fontSize: fontScale(isVerySmall ? 12 : 14) }
              ]}>{room.name}</Text>
              <Text style={[
                styles.roomSubtext,
                { fontSize: fontScale(isVerySmall ? 10 : 12) }
              ]}>{temp} • {hum}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      </View>
    </ScrollView>
  );
}

const getStyles = (responsiveDimensions) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  contentContainer: {
    paddingBottom: spacing.xxl,
    paddingTop: spacing.md,
  },
  contentContainerCentered: {
    // Do not force all children to center horizontally — this makes cards narrow on web.
    // Let contentWrapper handle centering via maxWidth; children should use width:'100%'.
    alignItems: 'stretch',
  },
  contentWrapper: {
    maxWidth: 1200,
    alignSelf: 'center',
    width: '100%',
    paddingHorizontal: spacing.md,
  },
  contentWrapperFixed: {
    width: 1100,
  },
  header: {
    ...commonStyles.spaceBetween,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xxl + spacing.md,
    paddingBottom: spacing.md,
    backgroundColor: colors.surface,
    borderBottomLeftRadius: responsiveDimensions.cardBorderRadius * 1.5,
    borderBottomRightRadius: responsiveDimensions.cardBorderRadius * 1.5,
    ...shadows.large,
    minHeight: responsiveDimensions.headerHeight,
  },
  headerLarge: {
    paddingTop: spacing.xl,
    paddingBottom: spacing.sm,
    borderBottomLeftRadius: responsiveDimensions.cardBorderRadius,
    borderBottomRightRadius: responsiveDimensions.cardBorderRadius,
  },
  greeting: {
    ...typography.h2,
  },
  subGreeting: {
    ...typography.body2,
    marginTop: spacing.xs,
  },
  headerLeft: {
    flex: 1,
  },
  greetingContainer: {
    ...commonStyles.row,
  },
  timeIcon: {
    marginRight: spacing.xs,
  },
  dateTimeContainer: {
    marginTop: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  dateText: {
    ...typography.body3,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  timeRow: {
    ...commonStyles.row,
    marginBottom: spacing.xs,
  },
  timeText: {
    fontSize: typography.h4.fontSize,
    color: colors.primary,
    fontWeight: 'bold',
    marginRight: spacing.sm,
  },
  homeStatusBadge: {
    ...commonStyles.row,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xs / 2,
    borderRadius: wp(3),
  },
  homeStatusText: {
    ...typography.caption,
    color: colors.textPrimary,
    marginLeft: spacing.xs / 2,
  },
  locationText: {
    ...typography.caption,
    color: colors.textTertiary,
  },
  profileButton: {
    width: responsiveDimensions.iconButtonSize,
    height: responsiveDimensions.iconButtonSize,
    borderRadius: responsiveDimensions.iconButtonSize / 2,
    backgroundColor: colors.surfaceLight,
    ...commonStyles.center,
    borderWidth: 2,
    borderColor: colors.primary,
  },
  statusBar: {
    ...commonStyles.row,
    backgroundColor: colors.surface,
    marginHorizontal: spacing.md,
    marginBottom: spacing.lg,
    padding: spacing.md,
    borderRadius: responsiveDimensions.cardBorderRadius,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'space-around',
    ...shadows.small,
  },
  statusBarItem: {
    ...commonStyles.row,
  },
  statusBarText: {
    ...typography.body3,
    color: colors.textPrimary,
    marginLeft: spacing.xs,
  },
  statusBarSmall: {
    padding: spacing.sm,
    marginHorizontal: spacing.sm,
  },
  statusBarTextSmall: {
    fontSize: 11,
    marginLeft: spacing.xs / 2,
  },
  sectionTitle: {
    ...typography.h4,
    marginHorizontal: spacing.md,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  sectionTitleDesktop: {
    ...typography.h2,
    marginHorizontal: spacing.xl,
    marginTop: spacing.xxl,
    marginBottom: spacing.lg,
  },
  homeControlsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  homeControlsGridTablet: {
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
    justifyContent: 'flex-start',
  },
  homeControlsGridDesktop: {
    paddingHorizontal: spacing.xl,
    gap: spacing.lg,
    justifyContent: 'flex-start',
  },
  homeControlCard: {
    borderRadius: responsiveDimensions.cardBorderRadius * 1.25,
    padding: spacing.md,
    marginBottom: spacing.md,
    ...shadows.medium,
  },
  mainHomeCard: {
    width: '100%',
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.primary,
    minHeight: responsiveDimensions.cardMinHeight,
  },
  mainHomeCardTablet: {
    minHeight: responsiveDimensions.cardMinHeight * 1.2,
    padding: spacing.lg,
  },
  mainHomeCardDesktop: {
    minHeight: responsiveDimensions.cardMinHeight * 1.4,
    padding: spacing.xl,
  },
  normalCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: responsiveDimensions.cardMinHeight * 0.8,
  },
  normalCardTablet: {
    minHeight: responsiveDimensions.cardMinHeight * 0.9,
    padding: spacing.lg,
  },
  normalCardDesktop: {
    minHeight: responsiveDimensions.cardMinHeight * 1.1,
    padding: spacing.lg,
  },
  controlCardContent: {
    ...commonStyles.center,
  },
  controlTitle: {
    marginTop: spacing.sm,
    textAlign: 'center',
    fontWeight: '600',
  },
  mainControlTitle: {
    ...typography.h5,
  },
  mainControlTitleDesktop: {
    ...typography.h3,
  },
  normalControlTitle: {
    ...typography.body2,
  },
  normalControlTitleDesktop: {
    ...typography.body1,
  },
  controlSubtitleDesktop: {
    ...typography.h6,
  },
  controlSubtitle: {
    ...typography.body2,
    color: colors.primary,
    fontWeight: 'bold',
    marginTop: spacing.xs,
  },
  sectionBox: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 1100,
  },
  scenesSection: {
    paddingHorizontal: spacing.md,
    marginBottom: spacing.lg,
  },
  sceneIndicator: {
    ...commonStyles.row,
    marginTop: spacing.xs,
  },
  sceneActive: {
    width: wp(4),
    height: wp(4),
    borderRadius: wp(2),
    backgroundColor: colors.success,
    marginRight: spacing.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sceneText: {
    ...typography.body1,
    color: colors.textPrimary,
  },
  favoriteSection: {
    flexDirection: 'row',
  flexWrap: 'wrap',
  gap: spacing.md,
  marginBottom: spacing.xxl,
  },
  favoriteSectionTablet: {
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
    justifyContent: 'flex-start',
  },
  favoriteSectionDesktop: {
    paddingHorizontal: spacing.xl,
    gap: spacing.lg,
    justifyContent: 'flex-start',
  },
  favoriteCard: {
    backgroundColor: colors.surface,
    borderRadius: responsiveDimensions.cardBorderRadius,
  padding: spacing.sm,
  ...commonStyles.center,
  marginBottom: spacing.sm,
    borderWidth: 1,
    position: 'relative',
    minHeight: responsiveDimensions.cardMinHeight * 0.7,
  // allow inline width to control layout; don't force center/max width on web
  },
  favoriteCardTablet: {
    padding: spacing.lg,
    minHeight: responsiveDimensions.cardMinHeight * 0.8,
  },
  favoriteCardDesktop: {
    padding: spacing.lg,
    minHeight: responsiveDimensions.cardMinHeight * 0.9,
  },
  favoriteActive: {
    borderColor: colors.primary,
  },
  favoriteInactive: {
    borderColor: colors.border,
  },
  favoriteText: {
    marginTop: spacing.xs,
    ...typography.body3,
    textAlign: 'center',
  },
  favoriteTextDesktop: {
    ...typography.body1,
  },
  favoriteRoomCard: {
    padding: spacing.xs,
    alignItems: 'center',
  justifyContent: 'flex-start',
    overflow: 'hidden',
    maxHeight: 220,
  },
  roomThumbnail: {
    width: '100%',
    height: 140,
    borderRadius: responsiveDimensions.cardBorderRadius,
    resizeMode: 'cover',
    backgroundColor: colors.border,
  },
  roomThumbnailLarge: {
    height: 200,
  },
  roomSubtext: {
    ...typography.caption,
    color: colors.textTertiary,
    marginTop: spacing.xs / 2,
  },
  favoriteActiveText: {
    color: colors.textPrimary,
  },
  favoriteInactiveText: {
    color: colors.textSecondary,
  },
  activeIndicator: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    width: wp(2),
    height: wp(2),
    borderRadius: wp(1),
    backgroundColor: colors.success,
  },
});