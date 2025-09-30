import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, useWindowDimensions, Platform, Alert } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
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

export default function AddDeviceScreen({ navigation }) {
  const { width: windowWidth } = useWindowDimensions();
  const deviceType = getDeviceType(windowWidth);
  const responsiveStyles = getResponsiveStyles(windowWidth);
  const [isAdding, setIsAdding] = useState(false);

  // Save device to AsyncStorage
  const saveDevice = async (device) => {
    try {
      setIsAdding(true);
      
      // Get existing devices
      const existingDevices = await AsyncStorage.getItem('smartHomeDevices');
      const devices = existingDevices ? JSON.parse(existingDevices) : [];
      
      // Create new device with unique ID
      const newDevice = {
        id: Date.now().toString(),
        name: device.name,
        icon: device.icon,
        category: device.category,
        color: device.color,
        status: 'Online',
        room: 'Unassigned',
        dateAdded: new Date().toISOString(),
      };
      
      // Add new device
      devices.push(newDevice);
      
      // Save back to storage
      await AsyncStorage.setItem('smartHomeDevices', JSON.stringify(devices));
      
      // Show success message
      Alert.alert(
        'Device Added Successfully! ✅',
        `${device.name} has been added to your smart home.`,
        [
          {
            text: 'Add Another',
            style: 'default'
          },
          {
            text: 'View Devices',
            onPress: () => navigation.navigate('ManageDevices')
          }
        ]
      );
      
    } catch (error) {
      console.error('Error saving device:', error);
      Alert.alert('Error', 'Failed to add device. Please try again.');
    } finally {
      setIsAdding(false);
    }
  };

  const deviceTypes = [
    { icon: 'lightbulb', name: 'Smart Light', category: 'Lighting', color: colors.warning },
    { icon: 'thermostat', name: 'Thermostat', category: 'Climate', color: colors.primary },
    { icon: 'security', name: 'Security Camera', category: 'Security', color: colors.error },
    { icon: 'sensors', name: 'Motion Sensor', category: 'Sensors', color: colors.secondary },
    { icon: 'lock', name: 'Smart Lock', category: 'Security', color: colors.success },
    { icon: 'speaker', name: 'Smart Speaker', category: 'Audio', color: colors.primary },
  ];

  return (
    <ScrollView 
      contentContainerStyle={[styles.contentContainerCentered, responsiveStyles.padding]} 
      style={styles.container}
    >
      <View style={styles.contentWrapper}>
        <View style={styles.header}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <MaterialIcons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={[styles.title, responsiveStyles.titleText]}>Add New Device</Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.content}>
          <Text style={styles.subtitle}>Select device type to add</Text>

          {deviceTypes.map((device, index) => (
            <TouchableOpacity 
              key={index} 
              style={[styles.deviceCard, componentStyles.glassCard]}
              onPress={() => saveDevice(device)}
              disabled={isAdding}
            >
              <View style={[
                styles.deviceIcon,
                { backgroundColor: `${device.color}20` }
              ]}>
                <MaterialIcons name={device.icon} size={28} color={device.color} />
              </View>
              <View style={styles.deviceInfo}>
                <Text style={styles.deviceName}>{device.name}</Text>
                <Text style={styles.deviceCategory}>{device.category}</Text>
              </View>
              <MaterialIcons name="chevron-right" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          ))}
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
    width: 56,
    height: 56,
    borderRadius: borderRadius.md,
    ...commonStyles.center,
  },
  deviceInfo: {
    flex: 1,
    marginLeft: spacing.lg,
  },
  deviceName: {
    ...typography.h6,
    marginBottom: spacing.xs,
  },
  deviceCategory: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});