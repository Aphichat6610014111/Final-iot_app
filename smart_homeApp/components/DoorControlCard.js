import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, useWindowDimensions, Vibration, Platform } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { 
  colors, 
  typography, 
  spacing, 
  shadows, 
  dimensions, 
  componentStyles, 
  borderRadius,
  glassEffects 
} from '../styles/globalStyles';

const commonStyles = {
  row: { flexDirection: 'row', alignItems: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' }
};

export default function DoorControlCard({ onDoorCommand, isLoading = false, doorStatus = 'unknown' }) {
  const { width } = useWindowDimensions();
  const [currentStatus, setCurrentStatus] = useState(doorStatus);
  
  const isSmall = width < 480;
  const isTablet = width >= 768 && width < 1024;
  const isDesktop = width >= 1024;

  useEffect(() => {
    setCurrentStatus(doorStatus);
  }, [doorStatus]);

  const getStatusInfo = () => {
    switch (currentStatus) {
      case 'open':
        return { 
          text: 'เปิด', 
          color: colors.success, 
          icon: 'door-front',
          glow: shadows.glowSuccess,
          status: 'online'
        };
      case 'close':
      case 'closed':
        return { 
          text: 'ปิด', 
          color: colors.primary, 
          icon: 'door-front',
          glow: shadows.glow,
          status: 'active'
        };
      case 'stopped':
        return { 
          text: 'หยุดฉุกเฉิน', 
          color: colors.error, 
          icon: 'warning',
          glow: shadows.glowError,
          status: 'offline'
        };
      default:
        return { 
          text: 'ไม่ทราบสถานะ', 
          color: colors.textTertiary, 
          icon: 'help-outline',
          glow: null,
          status: 'inactive'
        };
    }
  };

  const statusInfo = getStatusInfo();

  return (
    <View style={[
      styles.container, 
      isSmall && styles.containerSmall,
      statusInfo.glow && statusInfo.glow,
      currentStatus !== 'unknown' && styles.containerActive
    ]}>
      {/* Status Indicator */}
      <View style={styles.statusIndicatorContainer}>
        <View style={[componentStyles.statusIndicator, componentStyles[`status${statusInfo.status.charAt(0).toUpperCase() + statusInfo.status.slice(1)}`]]} />
        <Text style={styles.statusLabel}>SMART DOOR</Text>
      </View>

      <View style={styles.header}>
        <View style={styles.titleContainer}>
          <View style={[styles.iconContainer, { backgroundColor: `${statusInfo.color}20` }]}>
            <MaterialIcons 
              name={statusInfo.icon} 
              size={isSmall ? 24 : 28} 
              color={statusInfo.color} 
            />
          </View>
          <View style={styles.titleText}>
            <Text style={[styles.title, isSmall && { fontSize: 14 }]}>ประตูหน้าบ้าน</Text>
            <Text style={[styles.status, { color: statusInfo.color }, isSmall && { fontSize: 11 }]}>
              {statusInfo.text}
            </Text>
          </View>
        </View>
        
        {/* Connection Status */}
        <View style={styles.connectionStatus}>
          <View style={[styles.connectionDot, { backgroundColor: currentStatus !== 'unknown' ? colors.success : colors.error }]} />
          <Text style={styles.connectionText}>
            {currentStatus !== 'unknown' ? 'Connected' : 'Offline'}
          </Text>
        </View>
      </View>

      {/* Control Buttons */}
      <View style={[styles.buttonContainer, isSmall && styles.buttonContainerSmall]}>
        <TouchableOpacity
          style={[styles.button, styles.openButton, isSmall && styles.buttonSmall, isLoading && styles.buttonDisabled]}
          activeOpacity={0.7}
          onPress={() => {
            Vibration.vibrate(25);
            onDoorCommand && onDoorCommand('open');
          }}
          disabled={isLoading}
        >
          <View style={styles.buttonContent}>
            <MaterialIcons name="lock-open" size={isSmall ? 16 : 20} color="white" />
            <Text style={[styles.buttonText, isSmall && { fontSize: 10 }]}>เปิด</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, styles.closeButton, isSmall && styles.buttonSmall, isLoading && styles.buttonDisabled]}
          activeOpacity={0.7}
          onPress={() => {
            Vibration.vibrate(25);
            onDoorCommand && onDoorCommand('close');
          }}
          disabled={isLoading}
        >
          <View style={styles.buttonContent}>
            <MaterialIcons name="lock" size={isSmall ? 16 : 20} color="white" />
            <Text style={[styles.buttonText, isSmall && { fontSize: 10 }]}>ปิด</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, styles.stopButton, isSmall && styles.buttonSmall, isLoading && styles.buttonDisabled]}
          activeOpacity={0.8}
          onPress={() => {
            Vibration.vibrate([0, 50, 25, 50]);
            onDoorCommand && onDoorCommand('stop');
          }}
          disabled={isLoading}
        >
          <View style={styles.buttonContent}>
            <MaterialIcons name="stop" size={isSmall ? 16 : 20} color="white" />
            <Text style={[styles.buttonText, isSmall && { fontSize: 10 }]}>หยุด</Text>
          </View>
        </TouchableOpacity>
      </View>

      {isLoading && (
        <View style={styles.loadingOverlay}>
          <MaterialIcons name="hourglass-empty" size={24} color={colors.primary} />
          <Text style={styles.loadingText}>กำลังประมวลผล...</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Modern IoT Card Container
  container: {
    ...componentStyles.card,
    borderRadius: borderRadius.lg,
    position: 'relative',
    overflow: 'hidden',
  },
  containerSmall: {
    padding: spacing.sm,
  },
  containerActive: {
    borderColor: colors.borderAccent,
    ...Platform.select({
      web: {
        boxShadow: '0 0 20px rgba(0, 229, 255, 0.3)',
      },
    }),
  },

  // Status Indicator Section
  statusIndicatorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
    paddingVertical: spacing.xs,
  },
  statusLabel: {
    ...typography.caption,
    color: colors.textTertiary,
    marginLeft: spacing.xs,
    fontSize: 10,
  },

  // Header Section
  header: {
    marginBottom: spacing.lg,
  },
  titleContainer: {
    ...commonStyles.row,
    marginBottom: spacing.sm,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.md,
    ...commonStyles.center,
    marginRight: spacing.md,
  },
  titleText: {
    flex: 1,
  },
  title: {
    ...typography.h5,
    color: colors.textPrimary,
    fontWeight: '600',
    marginBottom: spacing.xs / 2,
  },
  status: {
    ...typography.status,
    fontSize: 12,
  },

  // Connection Status
  connectionStatus: {
    ...commonStyles.row,
    marginTop: spacing.xs,
  },
  connectionDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: spacing.xs,
  },
  connectionText: {
    ...typography.caption,
    color: colors.textTertiary,
    fontSize: 10,
  },
  // Modern Button Container
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  buttonContainerSmall: {
    flexDirection: 'column',
    gap: spacing.xs,
  },

  // Modern Smart Home Buttons
  button: {
    flex: 1,
    borderRadius: borderRadius.sm,
    minHeight: 48,
    position: 'relative',
    overflow: 'hidden',
    ...shadows.small,
    ...Platform.select({
      web: {
        transition: 'all 0.2s ease',
      },
    }),
  },
  buttonSmall: {
    minHeight: 40,
  },
  buttonContent: {
    ...commonStyles.center,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    gap: spacing.xs,
  },
  buttonDisabled: {
    opacity: 0.5,
  },

  // Button Color Variants
  openButton: {
    backgroundColor: colors.success,
    ...Platform.select({
      web: {
        background: `linear-gradient(135deg, ${colors.success}, ${colors.successLight})`,
      },
    }),
  },
  closeButton: {
    backgroundColor: colors.primary,
    ...Platform.select({
      web: {
        background: `linear-gradient(135deg, ${colors.primary}, ${colors.primaryLight})`,
      },
    }),
  },
  stopButton: {
    backgroundColor: colors.error,
    ...Platform.select({
      web: {
        background: `linear-gradient(135deg, ${colors.error}, ${colors.errorLight})`,
      },
    }),
  },
  // Button Text
  buttonText: {
    ...typography.buttonSmall,
    color: 'white',
    fontWeight: '600',
    fontSize: 12,
  },

  // Modern Loading Overlay
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.surfaceGlass,
    ...commonStyles.center,
    borderRadius: borderRadius.lg,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(8px)',
      },
    }),
  },
  loadingText: {
    ...typography.body2,
    color: colors.textPrimary,
    marginTop: spacing.sm,
    fontWeight: '500',
  },
});