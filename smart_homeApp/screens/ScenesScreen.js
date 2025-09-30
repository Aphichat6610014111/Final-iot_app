import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, useWindowDimensions, Platform, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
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

const commonStyles = {
  row: { flexDirection: 'row', alignItems: 'center' },
  spaceBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' }
};

export default function ScenesScreen({ navigation }) {
  const { width: windowWidth } = useWindowDimensions();
  const deviceType = getDeviceType(windowWidth);
  const responsiveStyles = getResponsiveStyles(windowWidth);
  
  const [activeTab, setActiveTab] = useState('Automation');
  const [selectedMode, setSelectedMode] = useState(null);

  const tabs = ['Automation', 'Manual', 'Pinned', 'Suggested'];
  
  const scenes = [
    { id: 1, name: 'Good Morning', icon: 'wb-sunny', active: false, color: colors.warning },
    { id: 2, name: 'Movie Time', icon: 'movie', active: false, color: colors.primary },
    { id: 3, name: 'Sleep Mode', icon: 'bedtime', active: false, color: colors.secondary },
    { id: 4, name: 'Away Mode', icon: 'security', active: false, color: colors.success },
  ];

  // Load selected mode from storage on component mount
  useEffect(() => {
    loadSelectedMode();
  }, []);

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

  const saveSelectedMode = async (mode) => {
    try {
      await AsyncStorage.setItem('selectedMode', JSON.stringify(mode));
    } catch (error) {
      console.log('Error saving selected mode:', error);
    }
  };

  const handleSceneSelect = (scene) => {
    if (selectedMode && selectedMode.id === scene.id) {
      // If clicking the same mode, deselect it
      setSelectedMode(null);
      saveSelectedMode(null);
    } else {
      // Select new mode
      setSelectedMode(scene);
      saveSelectedMode(scene);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView 
        contentContainerStyle={[styles.contentContainerCentered, responsiveStyles.padding]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.contentWrapper}>
        <Text style={[styles.title, responsiveStyles.titleText]}>Scenes</Text>
        
        {/* Tab Navigation */}
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false} 
          style={styles.tabContainer}
          contentContainerStyle={styles.tabContent}
        >
          {tabs.map((tab) => (
            <TouchableOpacity
              key={tab}
              style={[
                styles.tab, 
                componentStyles.glassCard,
                activeTab === tab && styles.activeTab
              ]}
              onPress={() => setActiveTab(tab)}
            >
              <Text style={[styles.tabText, activeTab === tab && styles.activeTabText]}>
                {tab}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Scene Cards */}
        <View style={styles.scenesList}>
          {scenes.map((scene) => (
            <TouchableOpacity
              key={scene.id}
              style={[
                styles.sceneCard, 
                componentStyles.glassCard,
                selectedMode && selectedMode.id === scene.id && styles.activeScene
              ]}
              onPress={() => handleSceneSelect(scene)}
            >
              <View style={styles.sceneInfo}>
                <View style={[
                  styles.sceneIcon,
                  { backgroundColor: `${scene.color}20` }
                ]}>
                  <MaterialIcons 
                    name={scene.icon === 'scene' ? 'auto-awesome' : scene.icon} 
                    size={24} 
                    color={scene.color} 
                  />
                </View>
                <View style={styles.sceneTextContainer}>
                  <Text style={styles.sceneName}>
                    {scene.name}
                  </Text>
                  <Text style={[
                    styles.sceneStatus,
                    { color: selectedMode && selectedMode.id === scene.id ? colors.success : colors.textSecondary }
                  ]}>
                    {selectedMode && selectedMode.id === scene.id ? 'ACTIVE' : 'INACTIVE'}
                  </Text>
                </View>
              </View>
              <View style={styles.sceneActions}>
                <TouchableOpacity style={[styles.actionButton, { backgroundColor: `${colors.primary}20` }]}>
                  <MaterialIcons name="edit" size={18} color={colors.primary} />
                </TouchableOpacity>
                <TouchableOpacity style={[styles.actionButton, { backgroundColor: `${colors.primary}20` }]}>
                  <MaterialIcons name="more-vert" size={18} color={colors.primary} />
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          ))}
        </View>

        {/* Action Buttons */}
        <View style={styles.bottomActions}>
          <TouchableOpacity 
            style={styles.primaryButton} 
            onPress={() => {
              console.log('Add new scene pressed');
              // Navigate to AddDevice screen or create new scene functionality
              navigation.navigate('AddDevice');
            }}
          >
            <MaterialIcons name="add" size={20} color={colors.background} />
            <Text style={styles.primaryButtonText}>Add new</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.secondaryButton} 
            onPress={() => {
              console.log('Manage scenes pressed');
              // Navigate to Settings or Devices screen for management
              navigation.navigate('Settings');
            }}
          >
            <MaterialIcons name="tune" size={18} color={colors.primary} />
            <Text style={styles.secondaryButtonText}>MANAGE</Text>
          </TouchableOpacity>
        </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.background,
    flex: 1,
  },
  contentContainerCentered: {
    flexGrow: 1,
    alignItems: 'center',
    paddingVertical: spacing.xl,
    paddingBottom: spacing.xxl,
  },
  contentWrapper: {
    width: '100%',
    maxWidth: 1100,
    paddingHorizontal: spacing.lg,
  },
  title: {
    ...typography.h1,
    marginBottom: spacing.xl,
    textAlign: 'center',
  },
  tabContainer: {
    marginBottom: spacing.xl,
  },
  tabContent: {
    paddingHorizontal: spacing.sm,
  },
  tab: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.full,
    marginRight: spacing.md,
  },
  activeTab: {
    backgroundColor: colors.primary,
  },
  tabText: {
    ...typography.body2,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  activeTabText: {
    color: colors.background,
    fontWeight: '600',
  },
  scenesList: {
    marginBottom: spacing.xl,
    paddingBottom: spacing.md,
  },
  sceneCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.lg,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.md,
    ...shadows.medium,
  },
  activeScene: {
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
  },
  sceneInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  sceneIcon: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sceneTextContainer: {
    marginLeft: spacing.lg,
    flex: 1,
  },
  sceneName: {
    ...typography.h4,
    marginBottom: spacing.xs,
  },
  sceneStatus: {
    ...typography.caption,
  },
  sceneActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  actionButton: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bottomActions: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
    marginTop: spacing.md,
  },
  primaryButton: {
    ...commonStyles.row,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    borderRadius: borderRadius.lg,
    flex: 2,
    justifyContent: 'center',
    minHeight: 48,
    ...shadows.medium,
  },
  primaryButtonText: {
    ...typography.buttonPrimary,
    color: colors.background,
    marginLeft: spacing.sm,
  },
  secondaryButton: {
    ...commonStyles.row,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.lg,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    flex: 1,
    justifyContent: 'center',
    minHeight: 48,
  },
  secondaryButtonText: {
    ...typography.buttonSmall,
    color: colors.primary,
    marginLeft: spacing.xs / 2,
  },
  contentContainerCentered: {
    flexGrow: 1,
     alignItems: 'stretch',
    justifyContent: 'flex-start',
    paddingVertical: 20,
  },
  contentWrapper: {
    width: '100%',
    maxWidth: 1100,
    paddingHorizontal: 20,
  },
});