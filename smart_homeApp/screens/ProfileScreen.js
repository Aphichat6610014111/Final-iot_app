import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Image, useWindowDimensions, Platform, Switch, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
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

export default function ProfileScreen({ navigation, route }) {
  const { width: windowWidth } = useWindowDimensions();
  const deviceType = getDeviceType(windowWidth);
  const responsiveStyles = getResponsiveStyles(windowWidth);
  
  const [notificationsEnabled, setNotificationsEnabled] = React.useState(true);
  
  // Get current user and logout function from route params
  const currentUser = route?.params?.currentUser;
  const onLogout = route?.params?.onLogout;

  const handleLogout = () => {
    Alert.alert(
      'ออกจากระบบ',
      'คุณต้องการออกจากระบบหรือไม่?',
      [
        { text: 'ยกเลิก', style: 'cancel' },
        { 
          text: 'ตกลง', 
          style: 'destructive',
          onPress: async () => {
            try {
              // ลบ Token และข้อมูลผู้ใช้ออกจาก AsyncStorage
              await AsyncStorage.multiRemove([
                'userToken',
                'userData',
                'currentUser',
                'userCredentials',
                'isLoggedIn'
              ]);
              
              console.log('User data cleared from AsyncStorage');
              
              // เรียก onLogout function หากมี
              if (onLogout) {
                onLogout();
              }
            } catch (error) {
              console.error('Error clearing user data:', error);
              Alert.alert('ข้อผิดพลาด', 'ไม่สามารถออกจากระบบได้ กรุณาลองใหม่อีกครั้ง');
            }
          }
        }
      ]
    );
  };

  const profileOptions = [
    { 
      section: 'General',
      items: [
        { icon: 'settings', title: 'Settings', onPress: () => navigation.navigate('Settings') },
        { icon: 'bar-chart', title: 'Statistics', onPress: () => navigation.navigate('Statistics') },
        { icon: 'person', title: 'User Info', onPress: () => navigation.navigate('UserInfo') },
        { icon: 'location-on', title: 'Location', onPress: () => navigation.navigate('Location') },
      ]
    },
    { 
      section: 'Support',
      items: [
        { icon: 'support', title: 'Support', onPress: () => navigation.navigate('Support') },
        { icon: 'search', title: 'Search', onPress: () => navigation.navigate('Search') },
        { icon: 'help', title: 'FAQ', onPress: () => navigation.navigate('FAQ') },
        { icon: 'report', title: 'Report', onPress: () => navigation.navigate('Report') },
      ]
    },
    { 
      section: 'Account',
      items: [
        { icon: 'delete', title: 'Delete profile', onPress: () => {}, danger: true },
        { icon: 'logout', title: 'Logout', onPress: handleLogout, danger: true },
      ]
    }
  ];

  return (
    <ScrollView 
      contentContainerStyle={[styles.contentContainerCentered, responsiveStyles.padding]} 
      style={styles.container}
    >
      <View style={styles.contentWrapper}>
        <Text style={[styles.title, responsiveStyles.titleText]}>Profile</Text>

        {/* User Profile Header */}
        <View style={[styles.profileHeader, componentStyles.glassCard]}>
          <View style={styles.avatar}>
            <MaterialIcons name="person" size={44} color={colors.primary} />
          </View>
          <View style={styles.userInfo}>
            <Text style={styles.userName}>
              {currentUser?.fullName || 'Smart Home User'}
            </Text>
            <Text style={styles.userEmail}>
              {currentUser?.email || 'user@smarthome.com'}
            </Text>
          </View>
        </View>

        {/* Notification Toggle */}
        <View style={[styles.notificationContainer, componentStyles.glassCard]}>
          <View style={styles.notificationInfo}>
            <MaterialIcons name="notifications" size={26} color={colors.primary} />
            <Text style={styles.notificationText}>Notifications</Text>
          </View>
          <Switch
            value={notificationsEnabled}
            onValueChange={setNotificationsEnabled}
            trackColor={{ false: colors.surfaceLight, true: colors.primary }}
            thumbColor={notificationsEnabled ? colors.textPrimary : colors.textSecondary}
          />
        </View>

        {/* Profile Options */}
        {profileOptions.map((section, sectionIndex) => (
          <View key={sectionIndex} style={[styles.section, componentStyles.glassCard]}>
            <Text style={styles.sectionTitle}>{section.section}</Text>
            {section.items.map((item, itemIndex) => (
              <TouchableOpacity
                key={itemIndex}
                style={[
                  styles.optionItem,
                  itemIndex < section.items.length - 1 && styles.optionBorder
                ]}
                onPress={item.onPress}
              >
                <View style={styles.optionLeft}>
                  <View style={[
                    styles.optionIcon,
                    { backgroundColor: `${item.danger ? colors.error : colors.primary}20` }
                  ]}>
                    <MaterialIcons 
                      name={item.icon} 
                      size={20} 
                      color={item.danger ? colors.error : colors.primary} 
                    />
                  </View>
                  <Text style={[
                    styles.optionText, 
                    item.danger && styles.dangerText
                  ]}>
                    {item.title}
                  </Text>
                </View>
                <MaterialIcons name="chevron-right" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            ))}
          </View>
        ))}

        {/* Quick Actions */}
        <View style={styles.quickActions}>
          <TouchableOpacity style={styles.quickActionButton}>
            <MaterialIcons name="favorite" size={28} color="#00D4FF" />
            <Text style={styles.quickActionText}>Favorites</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.quickActionButton}>
            <MaterialIcons name="lock" size={28} color="#00D4FF" />
            <Text style={styles.quickActionText}>Access</Text>
          </TouchableOpacity>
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
    justifyContent: 'flex-start',
    paddingVertical: spacing.lg,
  },
  contentWrapper: {
    width: '100%',
    maxWidth: 1100,
    paddingHorizontal: 20,
  },
  title: {
    ...typography.h1,
    marginTop: spacing.xxl,
    marginBottom: spacing.lg,
    textAlign: 'center',
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.lg,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.lg,
    ...shadows.medium,
  },
  avatar: {
    width: 70,
    height: 70,
    borderRadius: borderRadius.round,
    backgroundColor: colors.surfaceLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.lg,
    borderWidth: 2,
    borderColor: colors.primary,
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    ...typography.h4,
    marginBottom: spacing.xs,
  },
  userEmail: {
    ...typography.body2,
    color: colors.textSecondary,
  },
  notificationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1A1A1A',
    padding: 20,
    borderRadius: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#333333',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  notificationInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  notificationText: {
    marginLeft: 12,
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#A0A0A0',
    marginBottom: 16,
    marginLeft: 4,
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1A1A1A',
    padding: 18,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#333333',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 6,
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  optionText: {
    marginLeft: 12,
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '500',
  },
  dangerText: {
    color: '#FF4444',
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 24,
    marginBottom: 40,
  },
  quickActionButton: {
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    paddingHorizontal: 28,
    paddingVertical: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#333333',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  quickActionText: {
    marginTop: 8,
    fontSize: 14,
    color: '#00D4FF',
    fontWeight: '600',
  },
});