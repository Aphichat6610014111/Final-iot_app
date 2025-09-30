import React from 'react';
import { View, Text, StyleSheet, ScrollView, useWindowDimensions, Platform } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import {
  getDeviceType,
  getResponsiveStyles,
  getResponsivePadding,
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

export default function HistoryScreen() {
  const { width: windowWidth } = useWindowDimensions();
  const deviceType = getDeviceType(windowWidth);
  const responsiveStyles = getResponsiveStyles(windowWidth);

  return (
    <ScrollView 
      style={styles.container} 
      contentContainerStyle={[styles.contentContainerCentered, responsiveStyles.padding]}
    >
      <View style={styles.contentWrapper}>
        <Text style={[styles.title, responsiveStyles.titleText]}>History</Text>
        
        <View style={[styles.historyCard, componentStyles.glassCard]}>
          <MaterialIcons name="history" size={48} color={colors.primary} />
          <Text style={styles.subtitle}>Activity Logs</Text>
          <Text style={styles.description}>
            Device activity and system logs will be displayed here
          </Text>
        </View>

        <View style={[styles.historyCard, componentStyles.glassCard]}>
          <MaterialIcons name="analytics" size={48} color={colors.secondary} />
          <Text style={styles.subtitle}>Analytics</Text>
          <Text style={styles.description}>
            Usage statistics and performance charts coming soon
          </Text>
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
    justifyContent: 'center',
    paddingVertical: spacing.xl,
  },
  contentWrapper: {
    width: '100%',
    maxWidth: 1100,
    paddingHorizontal: spacing.lg,
  },
  title: { 
    ...typography.h1, 
    textAlign: 'center', 
    marginBottom: spacing.xl, 
  },
  historyCard: {
    alignItems: 'center',
    padding: spacing.xl,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.lg,
    ...shadows.medium,
  },
  subtitle: { 
    ...typography.h4, 
    textAlign: 'center', 
    marginVertical: spacing.md,
    color: colors.textPrimary,
  },
  description: {
    ...typography.body2,
    textAlign: 'center',
    color: colors.textSecondary,
    maxWidth: 300,
  },
});
