import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, useWindowDimensions, Platform, Alert } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import {
  getDeviceType,
  getResponsiveStyles,
  colors,
  typography,
  spacing,
  shadows,
  componentStyles,
  borderRadius
} from '../styles/globalStyles';

const commonStyles = {
  row: { flexDirection: 'row', alignItems: 'center' },
  spaceBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' }
};

export default function ManageDevicesScreen({ navigation }) {
  const { width: windowWidth } = useWindowDimensions();
  const deviceType = getDeviceType(windowWidth);
  const responsiveStyles = getResponsiveStyles(windowWidth);
  const [devices, setDevices] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // Load devices from AsyncStorage
  const loadDevices = async () => {
    try {
      setIsLoading(true);
      const savedDevices = await AsyncStorage.getItem('smartHomeDevices');
      
      if (savedDevices) {
        const parsedDevices = JSON.parse(savedDevices);
        setDevices(parsedDevices);
      } else {
        // Default devices if none saved
        const defaultDevices = [
          { id: '1', name: 'Living Room Light', status: 'Online', room: 'Living Room', icon: 'lightbulb', color: colors.warning },
          { id: '2', name: 'Kitchen Light', status: 'Online', room: 'Kitchen', icon: 'lightbulb', color: colors.warning },
          { id: '3', name: 'Motion Sensor', status: 'Online', room: 'Hallway', icon: 'sensors', color: colors.secondary },
        ];
        setDevices(defaultDevices);
        await AsyncStorage.setItem('smartHomeDevices', JSON.stringify(defaultDevices));
      }
    } catch (error) {
      console.error('Error loading devices:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Delete device function
  const deleteDevice = async (deviceId) => {
    Alert.alert(
      'Delete Device',
      'Are you sure you want to remove this device?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const updatedDevices = devices.filter(d => d.id !== deviceId);
              setDevices(updatedDevices);
              await AsyncStorage.setItem('smartHomeDevices', JSON.stringify(updatedDevices));
            } catch (error) {
              console.error('Error deleting device:', error);
            }
          }
        }
      ]
    );
  };

  // Load devices when screen focuses
  useFocusEffect(
    React.useCallback(() => {
      loadDevices();
    }, [])
  );

  useEffect(() => {
    loadDevices();
  }, []);

  return (
    <ScrollView 
      contentContainerStyle={[styles.contentContainerCentered, responsiveStyles.padding]} 
      style={styles.container}
    >
      <View style={styles.contentWrapper}>
        <View style={styles.header}>
          <TouchableOpacity 
            onPress={() => navigation.goBack()} 
            style={styles.backButton}
          >
            <MaterialIcons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={[styles.title, responsiveStyles.titleText]}>Manage Devices</Text>
          <TouchableOpacity style={styles.backButton}>
            <MaterialIcons name="more-vert" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        <View style={styles.content}>
          <Text style={styles.subtitle}>
            Your Smart Home Devices ({devices.length})
          </Text>
          
          {isLoading ? (
            <View style={styles.loadingContainer}>
              <MaterialIcons name="devices" size={48} color={colors.primary} />
              <Text style={styles.loadingText}>Loading devices...</Text>
            </View>
          ) : devices.length === 0 ? (
            <View style={styles.emptyContainer}>
              <MaterialIcons name="devices-off" size={64} color={colors.textSecondary} />
              <Text style={styles.emptyTitle}>No Devices Found</Text>
              <Text style={styles.emptySubtitle}>Add your first smart home device to get started</Text>
              <TouchableOpacity 
                style={styles.addFirstDeviceButton}
                onPress={() => navigation.navigate('AddDevice')}
              >
                <MaterialIcons name="add" size={20} color={colors.background} />
                <Text style={styles.addFirstDeviceText}>Add Device</Text>
              </TouchableOpacity>
            </View>
          ) : (
            devices.map((device) => (
            <TouchableOpacity 
              key={device.id} 
              style={[styles.deviceCard, componentStyles.glassCard]}
              onPress={() => console.log(`Managing ${device.name}`)}
            >
              <View style={[
                styles.deviceIcon,
                { backgroundColor: `${device.color}20` }
              ]}>
                <MaterialIcons name={device.icon} size={24} color={device.color} />
              </View>
              <View style={styles.deviceInfo}>
                <Text style={styles.deviceName}>{device.name}</Text>
                <Text style={styles.deviceRoom}>{device.room}</Text>
                <View style={styles.statusContainer}>
                  <View style={[
                    styles.statusDot,
                    { backgroundColor: device.status === 'Online' ? colors.success : colors.error }
                  ]} />
                  <Text style={[
                    styles.deviceStatus,
                    { color: device.status === 'Online' ? colors.success : colors.error }
                  ]}>
                    {device.status}
                  </Text>
                </View>
              </View>
              <View style={styles.deviceActions}>
                <TouchableOpacity style={[styles.actionButton, { backgroundColor: `${colors.primary}20` }]}>
                  <MaterialIcons name="settings" size={18} color={colors.primary} />
                </TouchableOpacity>
                <TouchableOpacity 
                  style={[styles.actionButton, { backgroundColor: `${colors.error}20` }]}
                  onPress={() => deleteDevice(device.id)}
                >
                  <MaterialIcons name="delete" size={18} color={colors.error} />
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
            ))
          )}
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
    flexGrow: 1,
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  contentWrapper: {
    width: '100%',
    maxWidth: 1100,
    paddingHorizontal: spacing.lg,
  },
  header: {
    ...commonStyles.spaceBetween,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    paddingTop: spacing.xxl,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surfaceLight,
    ...commonStyles.center,
  },
  title: {
    ...typography.h2,
    flex: 1,
    textAlign: 'center',
  },
  content: {
    padding: spacing.lg,
  },
  subtitle: {
    ...typography.h4,
    marginBottom: spacing.xl,
    textAlign: 'center',
    color: colors.textSecondary,
  },
  deviceCard: {
    ...commonStyles.row,
    padding: spacing.lg,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.md,
    ...shadows.medium,
  },
  deviceIcon: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.md,
    ...commonStyles.center,
    marginRight: spacing.lg,
  },
  deviceInfo: {
    flex: 1,
  },
  deviceName: {
    ...typography.h6,
    marginBottom: spacing.xs,
  },
  deviceRoom: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  statusContainer: {
    ...commonStyles.row,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: spacing.xs,
  },
  deviceStatus: {
    ...typography.caption,
    fontWeight: '600',
    fontSize: 11,
  },
  deviceActions: {
    ...commonStyles.row,
    gap: spacing.sm,
  },
  actionButton: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.sm,
    ...commonStyles.center,
  },
  
  // Loading and Empty States
  loadingContainer: {
    ...commonStyles.center,
    paddingVertical: spacing.xxl * 2,
  },
  loadingText: {
    ...typography.body2,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
  emptyContainer: {
    ...commonStyles.center,
    paddingVertical: spacing.xxl * 2,
  },
  emptyTitle: {
    ...typography.h4,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  emptySubtitle: {
    ...typography.body2,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.xl,
    maxWidth: 250,
  },
  addFirstDeviceButton: {
    ...commonStyles.row,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    ...shadows.medium,
  },
  addFirstDeviceText: {
    ...typography.buttonPrimary,
    color: colors.background,
    marginLeft: spacing.sm,
  },
});