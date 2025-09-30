import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, useWindowDimensions, Platform, Image } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { 
  colors, 
  typography, 
  spacing, 
  shadows, 
  componentStyles, 
  borderRadius,
  glassEffects 
} from '../styles/globalStyles';

const commonStyles = {
  row: { flexDirection: 'row', alignItems: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
  spaceBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }
};

export default function FrontDoorCard({ sensorData, onNavigateToDetail }) {
  const { width } = useWindowDimensions();
  
  const isSmall = width < 480;
  const isTablet = width >= 768 && width < 1024;
  const isDesktop = width >= 1024;

  // Get sensor data for Ultrasonic and TCRT5000
  const getUltrasonicData = () => {
    if (!sensorData?.sensors) return null;
    // Look for ultrasonic sensor data
    const keys = Object.keys(sensorData.sensors);
    const ultrasonicKey = keys.find(key => 
      key.toLowerCase().includes('ultrasonic') || 
      key.toLowerCase().includes('distance') ||
      key.toLowerCase().includes('hc-sr04') ||
      key.toLowerCase().includes('hc_sr04') ||
      key.toLowerCase().includes('sensor1') ||
      key.toLowerCase().includes('proximity')
    );
    return ultrasonicKey ? sensorData.sensors[ultrasonicKey] : null;
  };

  const getTCRTData = () => {
    if (!sensorData?.sensors) return null;
    // Look for TCRT5000 sensor data  
    const keys = Object.keys(sensorData.sensors);
    const tcrtKey = keys.find(key => 
      key.toLowerCase().includes('tcrt') || 
      key.toLowerCase().includes('tcrt5000') ||
      key.toLowerCase().includes('ir') ||
      key.toLowerCase().includes('line') ||
      key.toLowerCase().includes('sensor2') ||
      key.toLowerCase().includes('infrared') ||
      key.toLowerCase().includes('detect')
    );
    return tcrtKey ? sensorData.sensors[tcrtKey] : null;
  };

  const ultrasonicData = getUltrasonicData();
  const tcrtData = getTCRTData();

  // Get door status based on sensors
  const getDoorStatus = () => {
    if (!sensorData?.sensors) return { status: 'offline', color: colors.offline };
    
    // Check if door sensor exists
    const doorSensor = sensorData.sensors['Door/Object'];
    if (doorSensor) {
      if (doorSensor.door_open === true) {
        return { status: 'open', color: colors.warning, icon: 'door-open' };
      } else if (doorSensor.door_open === false) {
        return { status: 'closed', color: colors.success, icon: 'door-closed' };
      }
    }
    
    return { status: 'unknown', color: colors.textTertiary, icon: 'door-front' };
  };

  const doorStatus = getDoorStatus();

  // Smart alerts based on sensor data
  const getSmartAlert = () => {
    if (!ultrasonicData && !tcrtData) return null;
    
    const distance = ultrasonicData?.distance ?? ultrasonicData?.value;
    const objectDetected = tcrtData?.detected ?? tcrtData?.value > 0 ?? tcrtData?.state;
    
    if (objectDetected && distance && distance < 30) {
      return {
        type: 'warning',
        message: 'Object detected nearby',
        icon: 'warning'
      };
    }
    
    if (distance && distance < 10) {
      return {
        type: 'error', 
        message: 'Very close proximity alert',
        icon: 'emergency'
      };
    }
    
    if (objectDetected) {
      return {
        type: 'info',
        message: 'Motion detected',
        icon: 'visibility'
      };
    }
    
    return null;
  };

  const smartAlert = getSmartAlert();

  return (
    <TouchableOpacity
      style={[styles.container, isSmall && styles.containerSmall]}
      onPress={onNavigateToDetail}
      activeOpacity={0.8}
    >
      {/* Header with Status */}
      <View style={styles.header}>
        <View style={styles.titleContainer}>
          <View style={[styles.iconContainer, { backgroundColor: `${doorStatus.color}20` }]}>
            <Image 
              source={require('../assets/Front door.jpg')}
              style={styles.doorImage}
            />
          </View>
          <View style={styles.titleText}>
            <Text style={[styles.title, isSmall && { fontSize: 16 }]}>Front Door</Text>
            <Text style={[styles.subtitle, isSmall && { fontSize: 11 }]}>
              ประตูหน้าบ้าน
            </Text>
          </View>
        </View>
        
        <View style={styles.statusBadge}>
          <View style={[styles.statusDot, { backgroundColor: doorStatus.color }]} />
          <Text style={[styles.statusText, { color: doorStatus.color }]}>
            {doorStatus.status.toUpperCase()}
          </Text>
        </View>
      </View>

      {/* Smart Alert */}
      {smartAlert && (
        <View style={[styles.alertContainer, styles[`alert${smartAlert.type.charAt(0).toUpperCase() + smartAlert.type.slice(1)}`]]}>
          <MaterialIcons 
            name={smartAlert.icon} 
            size={16} 
            color={smartAlert.type === 'error' ? colors.error : 
                   smartAlert.type === 'warning' ? colors.warning : colors.primary} 
          />
          <Text style={[styles.alertText, {
            color: smartAlert.type === 'error' ? colors.error : 
                   smartAlert.type === 'warning' ? colors.warning : colors.primary
          }]}>
            {smartAlert.message}
          </Text>
        </View>
      )}

      {/* Sensor Data Grid */}
      <View style={styles.sensorGrid}>
        {/* Ultrasonic Distance Sensor */}
        <View style={styles.sensorCard}>
          <View style={styles.sensorHeader}>
            <MaterialIcons name="straighten" size={18} color={colors.primary} />
            <Text style={styles.sensorLabel}>DISTANCE</Text>
          </View>
          {ultrasonicData ? (
            <View style={styles.sensorValueContainer}>
              <Text style={styles.sensorValue}>
                {ultrasonicData.distance !== undefined ? 
                  `${parseFloat(ultrasonicData.distance).toFixed(1)}` : 
                  ultrasonicData.value !== undefined ?
                  `${parseFloat(ultrasonicData.value).toFixed(1)}` :
                  'N/A'
                }
              </Text>
              <Text style={styles.sensorUnit}>cm</Text>
            </View>
          ) : (
            <Text style={styles.sensorNoData}>No Signal</Text>
          )}
        </View>

        {/* TCRT5000 IR Sensor */}
        <View style={styles.sensorCard}>
          <View style={styles.sensorHeader}>
            <MaterialIcons name="visibility" size={18} color={colors.secondary} />
            <Text style={styles.sensorLabel}>IR DETECT</Text>
          </View>
          {tcrtData ? (
            <View style={styles.sensorValueContainer}>
              <Text style={[styles.sensorValue, { 
                fontSize: 14,
                color: (tcrtData.detected !== undefined ? tcrtData.detected : 
                       tcrtData.value !== undefined ? tcrtData.value > 0 :
                       tcrtData.state !== undefined ? tcrtData.state : false) ? 
                       colors.warning : colors.success 
              }]}>
                {(tcrtData.detected !== undefined ? tcrtData.detected : 
                  tcrtData.value !== undefined ? tcrtData.value > 0 :
                  tcrtData.state !== undefined ? tcrtData.state : false) ? 
                  'OBJECT' : 'CLEAR'}
              </Text>
            </View>
          ) : (
            <Text style={styles.sensorNoData}>No Signal</Text>
          )}
        </View>
      </View>

      {/* Additional Sensor Info */}
      {(ultrasonicData || tcrtData) && (
        <View style={styles.additionalInfo}>
          <View style={styles.infoRow}>
            <MaterialIcons name="schedule" size={12} color={colors.textTertiary} />
            <Text style={styles.infoText}>
              Real-time monitoring active
            </Text>
          </View>
          {ultrasonicData && (
            <View style={styles.infoRow}>
              <MaterialIcons name="speed" size={12} color={colors.textTertiary} />
              <Text style={styles.infoText}>
                Range: 2-400cm
              </Text>
            </View>
          )}
        </View>
      )}

      {/* Footer Info */}
      <View style={styles.footer}>
        <View style={styles.connectionInfo}>
          <MaterialIcons 
            name="wifi" 
            size={14} 
            color={sensorData ? colors.success : colors.error} 
          />
          <Text style={[styles.connectionText, { 
            color: sensorData ? colors.success : colors.error 
          }]}>
            {sensorData ? 'Connected' : 'Offline'}
          </Text>
        </View>
        
        <Text style={styles.lastUpdate}>
          {sensorData?.ts ? 
            `${new Date(sensorData.ts).toLocaleTimeString()}` : 
            'No data'
          }
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.md,
    ...shadows.medium,
    ...Platform.select({
      web: {
        transition: 'all 0.2s ease',
      },
    }),
  },
  containerSmall: {
    padding: spacing.sm,
  },

  // Header Section
  header: {
    ...commonStyles.spaceBetween,
    marginBottom: spacing.md,
  },
  titleContainer: {
    ...commonStyles.row,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.md,
    ...commonStyles.center,
    marginRight: spacing.md,
    overflow: 'hidden',
  },

  doorImage: {
    width: '100%',
    height: '100%',
    borderRadius: borderRadius.md,
    resizeMode: 'cover',
  },
  titleText: {
    flex: 1,
  },
  title: {
    ...typography.h5,
    color: colors.textPrimary,
    fontWeight: '600',
    marginBottom: 2,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textTertiary,
  },

  // Status Badge
  statusBadge: {
    ...commonStyles.row,
    backgroundColor: colors.surfaceLight,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: spacing.xs,
  },
  statusText: {
    ...typography.caption,
    fontSize: 10,
    fontWeight: '600',
  },

  // Smart Alert
  alertContainer: {
    ...commonStyles.row,
    backgroundColor: colors.surfaceLight,
    borderRadius: borderRadius.sm,
    padding: spacing.sm,
    marginBottom: spacing.sm,
    borderLeftWidth: 3,
  },
  alertError: {
    borderLeftColor: colors.error,
    backgroundColor: `${colors.error}15`,
  },
  alertWarning: {
    borderLeftColor: colors.warning,
    backgroundColor: `${colors.warning}15`,
  },
  alertInfo: {
    borderLeftColor: colors.primary,
    backgroundColor: `${colors.primary}15`,
  },
  alertText: {
    ...typography.caption,
    marginLeft: spacing.xs,
    fontSize: 11,
    fontWeight: '500',
  },

  // Sensor Grid
  sensorGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  sensorCard: {
    flex: 1,
    backgroundColor: colors.surfaceLight,
    borderRadius: borderRadius.md,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  sensorHeader: {
    ...commonStyles.row,
    marginBottom: spacing.xs,
  },
  sensorLabel: {
    ...typography.caption,
    marginLeft: spacing.xs,
    fontSize: 9,
    fontWeight: '600',
  },
  sensorValueContainer: {
    ...commonStyles.row,
    alignItems: 'baseline',
  },
  sensorValue: {
    ...typography.numeric,
    fontSize: 18,
    color: colors.textAccent,
  },
  sensorUnit: {
    ...typography.caption,
    marginLeft: spacing.xs,
    color: colors.textTertiary,
    fontSize: 10,
  },
  sensorNoData: {
    ...typography.body3,
    color: colors.textTertiary,
    fontStyle: 'italic',
  },

  // Additional Info Section
  additionalInfo: {
    backgroundColor: colors.surfaceAccent,
    borderRadius: borderRadius.sm,
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  infoRow: {
    ...commonStyles.row,
    marginBottom: spacing.xs / 2,
  },
  infoText: {
    ...typography.caption,
    marginLeft: spacing.xs,
    fontSize: 9,
    color: colors.textTertiary,
  },

  // Footer
  footer: {
    ...commonStyles.spaceBetween,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderDark,
  },
  connectionInfo: {
    ...commonStyles.row,
  },
  connectionText: {
    ...typography.caption,
    marginLeft: spacing.xs,
    fontSize: 10,
    fontWeight: '500',
  },
  lastUpdate: {
    ...typography.caption,
    color: colors.textTertiary,
    fontSize: 9,
  },
});
