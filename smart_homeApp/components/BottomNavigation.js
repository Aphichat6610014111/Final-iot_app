import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

export default function BottomNavigation({ navigation, activeTab = 'devices' }) {
  const navItems = [
    { key: 'home', icon: 'home', route: 'Home' },
    { key: 'devices', icon: 'devices', route: 'Devices' },
    { key: 'scenes', icon: 'scene', route: 'Scenes' },
    { key: 'profile', icon: 'person', route: 'Profile' },
  ];

  const handleNavigation = (route) => {
    // Navigate to the main tab
    navigation.navigate(route);
  };

  return (
    <View style={styles.container}>
      {navItems.map((item) => (
        <TouchableOpacity
          key={item.key}
          style={styles.navItem}
          onPress={() => handleNavigation(item.route)}
        >
          <MaterialIcons
            name={item.icon}
            size={24}
            color={activeTab === item.key ? '#007AFF' : '#666'}
          />
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    backgroundColor: '#1C1C1E',
    paddingVertical: 10,
    paddingHorizontal: 20,
    justifyContent: 'space-around',
    borderTopWidth: 1,
    borderTopColor: '#2C2C2E',
  },
  navItem: {
    padding: 10,
  },
});