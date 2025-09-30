import React from 'react';
import { SafeAreaView, Platform } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { MaterialIcons } from '@expo/vector-icons';
import { View, Text, StyleSheet, useWindowDimensions } from 'react-native';

// Import responsive design system
import {
  getDeviceType,
  getSimpleDeviceType,
  getDimensions,
  getResponsivePadding,
  getResponsiveSpacing,
  fontScale,
  colors,
  typography,
  spacing,
  BREAKPOINTS
} from './styles/globalStyles';

// Import web-only stylesheet when running on web
if (Platform.OS === 'web') {
  try {
    require('./styles/web.css');
  } catch (e) {
    // ignore if not available in some environments
    // console.warn('web.css not loaded', e);
  }
}

// Main screens
import DashboardScreen from './screens/ImprovedHomeScreen';
import DevicesScreen from './screens/DevicesScreen';
import ScenesScreen from './screens/ScenesScreen';
import ProfileScreen from './screens/ProfileScreen';

// Sub-screens for navigation
import RoomDetailScreen from './screens/RoomDetailScreen';
import RoomScheduleScreen from './screens/RoomScheduleScreen';
import HistoryScreen from './screens/HistoryScreen';
import SettingsScreen from './screens/SettingsScreen';
import LightsControl from './screens/LightsControl';
import AddDeviceScreen from './screens/AddDeviceScreen';
import ManageDevicesScreen from './screens/ManageDevicesScreen';
import StatisticsScreen from './screens/StatisticsScreen';
import UserInfoScreen from './screens/UserInfoScreen';
import SupportScreen from './screens/SupportScreen';
import RoomControlScreen from './screens/RoomControlScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

// Home Stack Navigator (Notification, Quick actions, Home stats, My scenes, Favorites, Access)
function HomeStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Dashboard" component={DashboardScreen} />
      <Stack.Screen name="RoomDetail" component={RoomDetailScreen} />
      <Stack.Screen name="RoomSchedule" component={RoomScheduleScreen} />
      <Stack.Screen name="History" component={HistoryScreen} />
      <Stack.Screen name="Lights" component={LightsControl} />
      <Stack.Screen name="AddDevice" component={AddDeviceScreen} />
      <Stack.Screen name="ManageDevices" component={ManageDevicesScreen} />
      <Stack.Screen name="Scenes" component={ScenesScreen} />
    </Stack.Navigator>
  );
}

// Devices Stack Navigator (All, Active, Favorites, Inactive, Needs setup, Rooms, Add new, Manage)
function DevicesStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="DevicesList" component={DevicesScreen} />
      <Stack.Screen name="RoomDetail" component={RoomDetailScreen} />
      <Stack.Screen name="RoomControl" component={RoomControlScreen} />
      <Stack.Screen name="AddDevice" component={AddDeviceScreen} />
      <Stack.Screen name="ManageDevices" component={ManageDevicesScreen} />
    </Stack.Navigator>
  );
}

// Scenes Stack Navigator (Automation, Manual, Pinned, Suggested, Manage, Edit, Add new)
function ScenesStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="ScenesList" component={ScenesScreen} />
      <Stack.Screen name="AddDevice" component={AddDeviceScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} />
    </Stack.Navigator>
  );
}

// Profile Stack Navigator (Settings, Statistics, User info, Location, Delete profile, Exit home, Support, Search, FAQ, Report)
function ProfileStack({ currentUser, onLogout }) {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen 
        name="ProfileMain" 
        component={ProfileScreen}
        initialParams={{ currentUser, onLogout }}
      />
      <Stack.Screen name="Settings" component={SettingsScreen} />
      <Stack.Screen name="Statistics" component={StatisticsScreen} />
      <Stack.Screen name="UserInfo" component={UserInfoScreen} />
      <Stack.Screen name="Support" component={SupportScreen} />
    </Stack.Navigator>
  );
}

const MainApp = ({ currentUser, onLogout }) => {
  // Screen size gate and responsive design
  const { width, height } = useWindowDimensions();
  const deviceType = getDeviceType(width);
  const simpleDeviceType = getSimpleDeviceType(width);
  const responsiveDimensions = getDimensions(width);
  const responsivePadding = getResponsivePadding(width);
  
  // Device type flags
  const isTablet = simpleDeviceType === 'tablet';
  const isDesktop = simpleDeviceType === 'desktop';
  const isSmall = deviceType === 'small' || width < BREAKPOINTS.sm;
  const isWide = deviceType === 'wide' || deviceType === 'ultrawide';
  
  return (
    <Tab.Navigator 
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarIcon: ({ color, size }) => {
            // Responsive icon sizing based on device type
            let iconSize = size;
            if (isWide) iconSize = size + 6;
            else if (isDesktop) iconSize = size + 4;
            else if (isTablet) iconSize = size + 2;
            else if (isSmall) iconSize = Math.max(size - 2, 16);
            
            if (route.name === 'Home') return <MaterialIcons name="home" size={iconSize} color={color} />;
            if (route.name === 'Devices') return <MaterialIcons name="devices" size={iconSize} color={color} />;
            if (route.name === 'Scenes') return <MaterialIcons name="auto-awesome" size={iconSize} color={color} />;
            if (route.name === 'Profile') return <MaterialIcons name="person" size={iconSize} color={color} />;
          },
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.inactive,
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopWidth: 1,
            borderTopColor: colors.border,
            elevation: Platform.OS === 'android' ? 20 : 0,
            shadowOpacity: Platform.OS === 'ios' ? 0.3 : 0,
            shadowRadius: Platform.OS === 'ios' ? 8 : 0,
            shadowOffset: Platform.OS === 'ios' ? { width: 0, height: -4 } : { width: 0, height: 0 },
            shadowColor: '#000',
            height: isWide ? responsiveDimensions.tabBarHeight * 1.4 :
                    isDesktop ? responsiveDimensions.tabBarHeight * 1.3 : 
                    isTablet ? responsiveDimensions.tabBarHeight * 1.1 : 
                    isSmall ? responsiveDimensions.tabBarHeight * 0.9 :
                    responsiveDimensions.tabBarHeight,
            paddingBottom: getResponsiveSpacing('sm', width),
            paddingTop: getResponsiveSpacing('sm', width),
            paddingHorizontal: isDesktop || isWide ? getResponsiveSpacing('xl', width) : 
                              isTablet ? getResponsiveSpacing('lg', width) : 0,
          },
          tabBarLabelStyle: {
            fontSize: fontScale(isSmall ? 10 : 12),
            fontWeight: '600',
          },
          // Web-specific optimizations
          ...(Platform.OS === 'web' && {
            tabBarItemStyle: {
              paddingVertical: getResponsiveSpacing('xs', width),
            },
          }),
        })}
      >
        <Tab.Screen 
          name="Home" 
          component={HomeStack} 
          options={{ title: 'Home' }} 
        />
        <Tab.Screen 
          name="Devices" 
          component={DevicesStack} 
          options={{ title: 'Devices' }} 
        />
        <Tab.Screen 
          name="Scenes" 
          component={ScenesStack} 
          options={{ title: 'Scenes' }} 
        />
        <Tab.Screen 
          name="Profile" 
          options={{ title: 'Profile' }}
        >
          {(props) => (
            <ProfileStack 
              {...props}
              currentUser={currentUser}
              onLogout={onLogout}
            />
          )}
        </Tab.Screen>
      </Tab.Navigator>
  );
};

export default MainApp;

const styles = StyleSheet.create({
  blockContainer: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    maxWidth: '100%',
    alignSelf: 'stretch',
    width: '100%'
  },
  title: {
    color: colors.textPrimary,
    fontSize: typography.h4.fontSize,
    fontWeight: '700',
    marginBottom: spacing.md,
    textAlign: 'center',
    lineHeight: typography.h4.fontSize * 1.3,
  },
  message: {
    color: colors.textSecondary,
    fontSize: typography.body2.fontSize,
    textAlign: 'center',
    lineHeight: typography.body2.fontSize * 1.5,
    maxWidth: 400,
  },
});
