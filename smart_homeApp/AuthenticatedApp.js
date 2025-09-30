import React, { useState, useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ActivityIndicator, View, StyleSheet } from 'react-native';

// Import authentication screens
import LoginScreen from './screens/LoginScreen';
import RegisterScreen from './screens/RegisterScreen';

// Import main app component
import MainApp from './MainApp';

// Import styles
import { colors, commonStyles } from './styles/globalStyles';

const Stack = createNativeStackNavigator();

const AuthenticatedApp = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);

  // Check authentication status on app start
  useEffect(() => {
    checkAuthStatus();
  }, []);

  const checkAuthStatus = async () => {
    try {
      const [userData, userToken, isLoggedIn] = await AsyncStorage.multiGet([
        'currentUser',
        'userToken', 
        'isLoggedIn'
      ]);
      
      // ตรวจสอบว่ามีข้อมูลผู้ใช้และ token หรือไม่
      if (userData[1] && userToken[1] && isLoggedIn[1] === 'true') {
        const user = JSON.parse(userData[1]);
        setCurrentUser(user);
        setIsAuthenticated(true);
      } else {
        // หากไม่มีข้อมูลครบถ้วน ให้ลบข้อมูลเก่าออกทั้งหมด
        await AsyncStorage.multiRemove([
          'userToken',
          'userData', 
          'currentUser',
          'userCredentials',
          'isLoggedIn'
        ]);
        setCurrentUser(null);
        setIsAuthenticated(false);
      }
    } catch (error) {
      console.error('Error checking auth status:', error);
      setCurrentUser(null);
      setIsAuthenticated(false);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAuthSuccess = async () => {
    await checkAuthStatus(); // Reload user data
    setIsAuthenticated(true);
  };

  const handleLogout = async () => {
    try {
      // ลบ Token และข้อมูลผู้ใช้ทั้งหมดออกจาก AsyncStorage
      await AsyncStorage.multiRemove([
        'userToken',
        'userData',
        'currentUser',
        'userCredentials',
        'isLoggedIn'
      ]);
      
      console.log('All user data cleared from AsyncStorage');
      setCurrentUser(null);
      setIsAuthenticated(false);
    } catch (error) {
      console.error('Error during logout:', error);
    }
  };

  // Show loading screen while checking authentication
  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      {isAuthenticated ? (
        <MainApp 
          currentUser={currentUser}
          onLogout={handleLogout}
        />
      ) : (
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen name="Login">
            {(props) => (
              <LoginScreen
                {...props}
                onAuthSuccess={handleAuthSuccess}
              />
            )}
          </Stack.Screen>
          <Stack.Screen name="Register">
            {(props) => (
              <RegisterScreen
                {...props}
                onAuthSuccess={handleAuthSuccess}
              />
            )}
          </Stack.Screen>
        </Stack.Navigator>
      )}
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    ...commonStyles.center,
    backgroundColor: colors.background,
  },
});

export default AuthenticatedApp;