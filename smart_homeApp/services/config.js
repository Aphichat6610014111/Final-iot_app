// API Configuration for Smart Home App
import { Platform } from 'react-native';
import Constants from 'expo-constants';

// 🔧 Configuration Settings
const CONFIG = {
  // เปลี่ยน IP นี้เมื่อเครื่อง Backend เปลี่ยน IP
  BACKEND_IP: '192.168.1.198',
  BACKEND_PORT: '5000',
  API_KEY: 'my-secret-key',
  
  // Development settings
  DEBUG_API: true, // เปิด/ปิด debug logs
  REQUEST_TIMEOUT: 10000, // 10 seconds
};

// 🎯 Auto-detect API Base URL based on platform
const getApiBaseUrl = () => {
  const { BACKEND_IP, BACKEND_PORT } = CONFIG;
  
  if (Constants.isDevice) {
    // Physical device - ใช้ IP ของเครื่องคอมพิวเตอร์
    return `http://${BACKEND_IP}:${BACKEND_PORT}`;
  } else if (Platform.OS === 'android') {
    // Android emulator - ใช้ special IP
    return `http://10.0.2.2:${BACKEND_PORT}`;
  } else if (Platform.OS === 'ios') {
    // iOS simulator - ใช้ localhost
    return `http://localhost:${BACKEND_PORT}`;
  } else {
    // Web platform - ใช้ localhost
    return `http://localhost:${BACKEND_PORT}`;
  }
};

// 📱 Platform Detection
const getPlatformInfo = () => {
  return {
    platform: Platform.OS,
    isDevice: Constants.isDevice,
    isEmulator: !Constants.isDevice,
    deviceName: Constants.deviceName || 'Unknown',
    apiUrl: getApiBaseUrl(),
  };
};

// 🔍 Network Testing
const testNetworkConnection = async () => {
  const url = `${getApiBaseUrl()}/health`;
  
  try {
    console.log('🔍 Testing network connection...');
    console.log('📱 Platform Info:', getPlatformInfo());
    console.log('🌐 Testing URL:', url);
    
    const response = await fetch(url, {
      method: 'GET',
      timeout: CONFIG.REQUEST_TIMEOUT,
    });
    
    const isHealthy = response.ok;
    const status = response.status;
    
    console.log(`✅ Network Test: ${isHealthy ? 'SUCCESS' : 'FAILED'} (${status})`);
    
    return {
      success: isHealthy,
      status,
      url,
      platform: getPlatformInfo(),
    };
  } catch (error) {
    console.error('❌ Network Test Failed:', error.message);
    
    return {
      success: false,
      error: error.message,
      url,
      platform: getPlatformInfo(),
      suggestions: getNetworkSuggestions(error),
    };
  }
};

// 💡 Network Troubleshooting Suggestions
const getNetworkSuggestions = (error) => {
  const suggestions = [];
  
  if (error.message.includes('Network request failed')) {
    suggestions.push('ตรวจสอบว่า Backend Server ทำงานอยู่หรือไม่');
    suggestions.push('ตรวจสอบ IP Address ใน CONFIG.BACKEND_IP');
    
    if (Platform.OS === 'android') {
      suggestions.push('ลองใช้ IP: 10.0.2.2 สำหรับ Android Emulator');
    } else if (Platform.OS === 'ios') {
      suggestions.push('ลองใช้ IP: localhost สำหรับ iOS Simulator');
    }
    
    suggestions.push('ตรวจสอบว่าอุปกรณ์อยู่ WiFi เดียวกันกับ Backend');
  }
  
  if (error.message.includes('timeout')) {
    suggestions.push('เพิ่ม REQUEST_TIMEOUT ในการตั้งค่า');
    suggestions.push('ตรวจสอบความเร็วอินเทอร์เน็ต');
  }
  
  return suggestions;
};

// 🚀 Export Configuration
export default {
  ...CONFIG,
  API_BASE_URL: getApiBaseUrl(),
  getPlatformInfo,
  testNetworkConnection,
  getNetworkSuggestions,
};

// 📋 Usage Examples:
/*

// ใน apiService.js:
import config from './config';
const API_BASE_URL = config.API_BASE_URL;

// ใน LoginScreen.js:
import config from '../services/config';

const testConnection = async () => {
  const result = await config.testNetworkConnection();
  if (!result.success) {
    console.log('Suggestions:', result.suggestions);
  }
};

// ดู Platform Info:
console.log('Platform:', config.getPlatformInfo());

*/