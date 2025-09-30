// API Service for Smart Home Backend
import config from './config';

const API_BASE_URL = config.API_BASE_URL; // Auto-detect based on platform
const API_KEY = config.API_KEY;

class ApiService {
  constructor() {
    this.baseURL = API_BASE_URL;
    this.apiKey = API_KEY;
  }

  // Helper method for making API calls
  async makeRequest(endpoint, options = {}) {
    const url = `${this.baseURL}${endpoint}`;
    const config = {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(options.requiresAuth && { 'x-api-key': this.apiKey }),
        ...options.headers,
      },
      ...options,
    };

    if (options.body && typeof options.body === 'object') {
      config.body = JSON.stringify(options.body);
    }

    try {
      console.log(`📡 API Request: ${config.method} ${url}`);
      console.log(`📱 Config:`, {
        method: config.method,
        headers: config.headers,
        body: config.body ? 'Present' : 'None'
      });

      const response = await fetch(url, config);
      
      console.log(`✅ Response Status: ${response.status}`);
      
      // ตรวจสอบว่า response เป็น JSON หรือไม่
      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error(`Invalid response type: ${contentType}. Expected JSON.`);
      }
      
      const data = await response.json();
      console.log(`📄 Response Data:`, data);

      if (!response.ok) {
        throw new Error(data.error || `HTTP Error: ${response.status} ${response.statusText}`);
      }

      return { success: true, data, status: response.status };
    } catch (error) {
      console.error('❌ API Error:', error);
      console.error('🔍 Error Details:', {
        message: error.message,
        name: error.name,
        stack: error.stack?.split('\n')[0] // แค่บรรทัดแรก
      });
      
      // แยกประเภท error
      let errorMessage = 'เกิดข้อผิดพลาดในการเชื่อมต่อ';
      
      if (error.name === 'TypeError' && error.message.includes('Network request failed')) {
        errorMessage = 'ไม่สามารถเชื่อมต่อกับเซิร์ฟเวอร์ได้ กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ต';
      } else if (error.message.includes('timeout')) {
        errorMessage = 'การเชื่อมต่อใช้เวลานานเกินไป';
      } else if (error.message.includes('Invalid response type')) {
        errorMessage = 'เซิร์ฟเวอร์ส่งข้อมูลผิดรูปแบบ';
      }
      
      return { 
        success: false, 
        error: error.message || errorMessage,
        friendlyError: errorMessage,
        status: error.status || 0
      };
    }
  }

  // Health check
  async checkHealth() {
    return this.makeRequest('/health');
  }

  // System health
  async getSystemHealth() {
    return this.makeRequest('/api/system/health');
  }

  // User Management APIs
  async registerUser(userData) {
    return this.makeRequest('/api/users/register', {
      method: 'POST',
      body: userData,
    });
  }

  async loginUser(credentials) {
    return this.makeRequest('/api/users/login', {
      method: 'POST',
      body: credentials,
    });
  }

  async checkAvailability(field, value) {
    return this.makeRequest(`/api/users/check-availability?${field}=${encodeURIComponent(value)}`);
  }

  async getUserProfile(userId) {
    return this.makeRequest(`/api/users/profile/${userId}`);
  }

  async updateUserProfile(userId, profileData) {
    return this.makeRequest(`/api/users/profile/${userId}`, {
      method: 'PUT',
      body: profileData,
    });
  }

  // Room Management APIs
  async getRooms(userId) {
    return this.makeRequest(`/api/rooms/${userId}`);
  }

  async createRoom(roomData) {
    return this.makeRequest('/api/rooms', {
      method: 'POST',
      body: roomData,
    });
  }

  async updateRoom(roomId, roomData) {
    return this.makeRequest(`/api/rooms/${roomId}`, {
      method: 'PUT',
      body: roomData,
    });
  }

  async deleteRoom(roomId) {
    return this.makeRequest(`/api/rooms/${roomId}`, {
      method: 'DELETE',
    });
  }

  // Device Management APIs
  async getDevices(userId, room = null) {
    const query = room ? `?room=${encodeURIComponent(room)}` : '';
    return this.makeRequest(`/api/devices/${userId}${query}`);
  }

  async createDevice(deviceData) {
    return this.makeRequest('/api/devices', {
      method: 'POST',
      body: deviceData,
    });
  }

  async updateDevice(deviceId, deviceData) {
    return this.makeRequest(`/api/devices/${deviceId}`, {
      method: 'PUT',
      body: deviceData,
    });
  }

  async deleteDevice(deviceId) {
    return this.makeRequest(`/api/devices/${deviceId}`, {
      method: 'DELETE',
    });
  }

  // Command & Control APIs
  async sendCommand(deviceId, room, command) {
    return this.makeRequest('/api/commands', {
      method: 'POST',
      requiresAuth: true,
      body: {
        device_id: deviceId,
        room: room,
        command: command,
      },
    });
  }

  async sendBulkCommands(commands) {
    return this.makeRequest('/api/bulk/commands', {
      method: 'POST',
      requiresAuth: true,
      body: { commands },
    });
  }

  async getDeviceCommands(deviceId) {
    return this.makeRequest(`/api/commands/${deviceId}`, {
      requiresAuth: true,
    });
  }

  // Sensor Data APIs
  async sendSensorData(sensorData) {
    return this.makeRequest('/api/sensor', {
      method: 'POST',
      requiresAuth: true,
      body: sensorData,
    });
  }

  async getLatestSensorData() {
    return this.makeRequest('/api/sensor/latest');
  }

  async getRealtimeSensorData(room, limit = 20) {
    return this.makeRequest(`/api/realtime/sensor/${encodeURIComponent(room)}?limit=${limit}`);
  }

  // Schedule Management APIs
  async createSchedule(scheduleData) {
    return this.makeRequest('/api/schedules', {
      method: 'POST',
      requiresAuth: true,
      body: scheduleData,
    });
  }

  async getDeviceSchedules(deviceId) {
    return this.makeRequest(`/api/schedules/${deviceId}`, {
      requiresAuth: true,
    });
  }

  async updateSchedule(scheduleId, scheduleData) {
    return this.makeRequest(`/api/schedules/${scheduleId}`, {
      method: 'PUT',
      requiresAuth: true,
      body: scheduleData,
    });
  }

  async deleteSchedule(scheduleId) {
    return this.makeRequest(`/api/schedules/${scheduleId}`, {
      method: 'DELETE',
      requiresAuth: true,
    });
  }

  // Notification APIs
  async getNotifications(userId, params = {}) {
    const query = new URLSearchParams(params).toString();
    const queryString = query ? `?${query}` : '';
    return this.makeRequest(`/api/notifications/${userId}${queryString}`);
  }

  async createNotification(notificationData) {
    return this.makeRequest('/api/notifications', {
      method: 'POST',
      body: notificationData,
    });
  }

  async markNotificationRead(notificationId) {
    return this.makeRequest(`/api/notifications/${notificationId}/read`, {
      method: 'PUT',
    });
  }

  async markAllNotificationsRead(userId) {
    return this.makeRequest(`/api/notifications/${userId}/read-all`, {
      method: 'PUT',
    });
  }

  async deleteNotification(notificationId) {
    return this.makeRequest(`/api/notifications/${notificationId}`, {
      method: 'DELETE',
    });
  }

  // Scene Management APIs
  async getScenes(userId) {
    return this.makeRequest(`/api/scenes/${userId}`);
  }

  async createScene(sceneData) {
    return this.makeRequest('/api/scenes', {
      method: 'POST',
      body: sceneData,
    });
  }

  async executeScene(sceneId) {
    return this.makeRequest(`/api/scenes/${sceneId}/execute`, {
      method: 'POST',
      requiresAuth: true,
    });
  }

  async updateScene(sceneId, sceneData) {
    return this.makeRequest(`/api/scenes/${sceneId}`, {
      method: 'PUT',
      body: sceneData,
    });
  }

  async deleteScene(sceneId) {
    return this.makeRequest(`/api/scenes/${sceneId}`, {
      method: 'DELETE',
    });
  }

  // Dashboard & Statistics APIs
  async getDashboard(userId) {
    return this.makeRequest(`/api/dashboard/${userId}`);
  }

  async getStatistics(userId, params = {}) {
    const query = new URLSearchParams(params).toString();
    const queryString = query ? `?${query}` : '';
    return this.makeRequest(`/api/statistics/${userId}${queryString}`);
  }

  // History & Search APIs
  async getSensorHistory(params = {}) {
    const query = new URLSearchParams(params).toString();
    const queryString = query ? `?${query}` : '';
    return this.makeRequest(`/api/history/sensor${queryString}`);
  }

  async getCommandHistory(params = {}) {
    const query = new URLSearchParams(params).toString();
    const queryString = query ? `?${query}` : '';
    return this.makeRequest(`/api/history/commands${queryString}`);
  }

  async searchData(searchQuery, type = null, userId = null) {
    const params = new URLSearchParams({ q: searchQuery });
    if (type) params.append('type', type);
    if (userId) params.append('userId', userId);
    return this.makeRequest(`/api/search?${params.toString()}`);
  }

  // Legacy room/device endpoints (for backward compatibility)
  async getRoomsLegacy() {
    return this.makeRequest('/api/rooms');
  }

  async getDevicesLegacy() {
    return this.makeRequest('/api/devices');
  }
}

// Export singleton instance
const apiService = new ApiService();
export default apiService;

// Export class for custom instances
export { ApiService };

// Export commonly used functions
export const {
  checkHealth,
  registerUser,
  loginUser,
  checkAvailability,
  getRooms,
  getDevices,
  sendCommand,
  getDashboard,
  getNotifications,
  getScenes,
} = apiService;