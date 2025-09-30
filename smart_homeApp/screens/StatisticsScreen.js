import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, useWindowDimensions, Platform } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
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

export default function StatisticsScreen({ navigation }) {
  const { width: windowWidth } = useWindowDimensions();
  const deviceType = getDeviceType(windowWidth);
  const responsiveStyles = getResponsiveStyles(windowWidth);

  const stats = [
    { title: 'Energy Usage', value: '245 kWh', change: '-12%', icon: 'flash-on', color: colors.primary },
    { title: 'Devices Online', value: '12/15', change: '+2', icon: 'devices', color: colors.success },
    { title: 'Scenes Activated', value: '34', change: '+8%', icon: 'scene', color: colors.secondary },
    { title: 'Cost Savings', value: '$45.20', change: '-15%', icon: 'savings', color: colors.warning },
  ];

  return (
    <View style={[styles.container, responsiveStyles.padding]}>
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <MaterialIcons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.title, responsiveStyles.titleText]}>Statistics</Text>
        <TouchableOpacity style={styles.backButton}>
          <MaterialIcons name="more-vert" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content}>
        <Text style={styles.subtitle}>This Month</Text>
        
        {stats.map((stat, index) => (
          <View key={index} style={[styles.statCard, componentStyles.glassCard]}>
            <View style={[styles.statIcon, { backgroundColor: `${stat.color}20` }]}>
              <MaterialIcons name={stat.icon} size={24} color={stat.color} />
            </View>
            <View style={styles.statInfo}>
              <Text style={styles.statTitle}>{stat.title}</Text>
              <Text style={styles.statValue}>{stat.value}</Text>
            </View>
            <View style={styles.statChange}>
              <Text style={[
                styles.changeText,
                stat.change.includes('-') ? styles.positive : styles.negative
              ]}>
                {stat.change}
              </Text>
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  content: {
    padding: 16,
  },
  subtitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 16,
  },
  statCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f0f8ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  statInfo: {
    flex: 1,
  },
  statTitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  statChange: {
    alignItems: 'flex-end',
  },
  changeText: {
    fontSize: 14,
    fontWeight: '600',
  },
  positive: {
    color: colors.success,
  },
  negative: {
    color: colors.error,
  },
});