# Smart Home Backend API Documentation

## Overview
API สำหรับระบบ Smart Home ที่รองรับการจัดการผู้ใช้, ห้อง, อุปกรณ์, การแจ้งเตือน, ซีน และข้อมูลเซนเซอร์

## Authentication
ส่วนใหญ่ของ API endpoints ที่เกี่ยวข้องกับการควบคุมอุปกรณ์จะต้องใช้ API Key ในส่วนหัว:
```
x-api-key: your-secret-key
```

## Base URL
```
http://localhost:5000
```

## API Endpoints

### 1. User Management

#### สมัครสมาชิก
```http
POST /api/users/register
Content-Type: application/json

{
  "username": "john_doe",
  "email": "john@example.com",
  "password": "password123",
  "firstName": "John",
  "lastName": "Doe",
  "phone": "0812345678"
}
```

#### เข้าสู่ระบบ
```http
POST /api/users/login
Content-Type: application/json

{
  "username": "john_doe",
  "password": "password123"
}
```

#### ดูข้อมูลโปรไฟล์
```http
GET /api/users/profile/{userId}
```

#### อัปเดตโปรไฟล์
```http
PUT /api/users/profile/{userId}
Content-Type: application/json

{
  "firstName": "John",
  "lastName": "Smith",
  "phone": "0887654321",
  "preferences": {
    "theme": "dark",
    "notifications": true,
    "language": "th"
  }
}
```

### 2. Room Management

#### ดูห้องทั้งหมด
```http
GET /api/rooms/{userId}
```

#### สร้างห้องใหม่
```http
POST /api/rooms
Content-Type: application/json

{
  "name": "ห้องนอน",
  "description": "ห้องนอนหลัก",
  "icon": "bed",
  "color": "#FF6B6B",
  "userId": "user_id_here"
}
```

#### แก้ไขห้อง
```http
PUT /api/rooms/{roomId}
Content-Type: application/json

{
  "name": "ห้องนอนใหม่",
  "description": "คำอธิบายใหม่",
  "icon": "bedroom",
  "color": "#4ECDC4"
}
```

#### ลบห้อง
```http
DELETE /api/rooms/{roomId}
```

### 3. Device Management

#### ดูอุปกรณ์ทั้งหมด
```http
GET /api/devices/{userId}?room=ห้องนอน
```

#### เพิ่มอุปกรณ์ใหม่
```http
POST /api/devices
Content-Type: application/json

{
  "deviceId": "ESP32_001",
  "name": "หลอดไฟหลัก",
  "type": "light",
  "room": "ห้องนอน",
  "roomId": "room_id_here",
  "userId": "user_id_here"
}
```

#### อัปเดตอุปกรณ์
```http
PUT /api/devices/{deviceId}
Content-Type: application/json

{
  "name": "หลอดไฟใหม่",
  "status": "online",
  "properties": {
    "state": "on",
    "brightness": 80
  }
}
```

#### ลบอุปกรณ์
```http
DELETE /api/devices/{deviceId}
```

### 4. Command & Control

#### ส่งคำสั่งไปยังอุปกรณ์
```http
POST /api/commands
x-api-key: your-secret-key
Content-Type: application/json

{
  "device_id": "ESP32_001",
  "room": "ห้องนอน",
  "command": "on"
}
```

#### ส่งคำสั่งหลายอุปกรณ์
```http
POST /api/bulk/commands
x-api-key: your-secret-key
Content-Type: application/json

{
  "commands": [
    {
      "device_id": "ESP32_001",
      "room": "ห้องนอน",
      "command": "on"
    },
    {
      "device_id": "ESP32_002", 
      "room": "ห้องนั่งเล่น",
      "command": "off"
    }
  ]
}
```

#### อุปกรณ์ขอคำสั่ง (polling)
```http
GET /api/commands/{device_id}
x-api-key: your-secret-key
```

### 5. Sensor Data

#### ส่งข้อมูลเซนเซอร์ (จาก ESP32)
```http
POST /api/sensor
x-api-key: your-secret-key
Content-Type: application/json

{
  "sensors": {
    "ห้องนอน": {
      "temp": 25.5,
      "hum": 60.2,
      "light_status": "on"
    },
    "Door/Object": {
      "tcrt_value": 1500,
      "status": "Close",
      "distance_cm": 10.5
    }
  }
}
```

#### ดูข้อมูลเซนเซอร์ล่าสุด
```http
GET /api/sensor/latest
```

#### ดูข้อมูล Real-time ของห้อง
```http
GET /api/realtime/sensor/{room}?limit=20
```

### 6. Schedule Management

#### สร้างตารางเวลา
```http
POST /api/schedules
x-api-key: your-secret-key
Content-Type: application/json

{
  "device_id": "ESP32_001",
  "room": "ห้องนอน",
  "time": "18:30",
  "state": "on",
  "days": [1, 2, 3, 4, 5],
  "enabled": true
}
```

#### ดูตารางเวลาของอุปกรณ์
```http
GET /api/schedules/{device_id}
x-api-key: your-secret-key
```

#### แก้ไขตารางเวลา
```http
PUT /api/schedules/{scheduleId}
x-api-key: your-secret-key
Content-Type: application/json

{
  "time": "19:00",
  "enabled": false
}
```

#### ลบตารางเวลา
```http
DELETE /api/schedules/{scheduleId}
x-api-key: your-secret-key
```

### 7. Notifications

#### ดูการแจ้งเตือน
```http
GET /api/notifications/{userId}?limit=50&page=1&unreadOnly=true
```

#### สร้างการแจ้งเตือน
```http
POST /api/notifications
Content-Type: application/json

{
  "userId": "user_id_here",
  "title": "แจ้งเตือนทดสอบ",
  "message": "นี่คือข้อความทดสอบ",
  "type": "info",
  "priority": "normal"
}
```

#### อ่านการแจ้งเตือน
```http
PUT /api/notifications/{notificationId}/read
```

#### อ่านทั้งหมด
```http
PUT /api/notifications/{userId}/read-all
```

#### ลบการแจ้งเตือน
```http
DELETE /api/notifications/{notificationId}
```

### 8. Scene Management

#### ดูซีนทั้งหมด
```http
GET /api/scenes/{userId}
```

#### สร้างซีนใหม่
```http
POST /api/scenes
Content-Type: application/json

{
  "name": "โหมดนอน",
  "description": "ปิดไฟทั้งหมดและล็อกประตู",
  "icon": "moon",
  "userId": "user_id_here",
  "devices": [
    {
      "deviceId": "ESP32_001",
      "room": "ห้องนอน",
      "state": "off"
    },
    {
      "deviceId": "ESP32_002",
      "room": "ห้องนั่งเล่น", 
      "state": "off"
    }
  ]
}
```

#### เรียกใช้ซีน
```http
POST /api/scenes/{sceneId}/execute
x-api-key: your-secret-key
```

#### แก้ไขซีน
```http
PUT /api/scenes/{sceneId}
Content-Type: application/json

{
  "name": "โหมดนอนใหม่",
  "devices": [...]
}
```

#### ลบซีน
```http
DELETE /api/scenes/{sceneId}
```

### 9. History & Search

#### ประวัติข้อมูลเซนเซอร์
```http
GET /api/history/sensor?room=ห้องนอน&startDate=2024-01-01&endDate=2024-01-31&limit=100&page=1
```

#### ประวัติการสั่งงาน
```http
GET /api/history/commands?device_id=ESP32_001&limit=50
```

#### ค้นหาข้อมูล
```http
GET /api/search?q=ห้องนอน&type=rooms&userId=user_id_here
```

### 10. Dashboard & Statistics

#### ข้อมูลแดชบอร์ด
```http
GET /api/dashboard/{userId}
```

#### สถิติการใช้งาน
```http
GET /api/statistics/{userId}?startDate=2024-01-01&endDate=2024-01-31
```

#### ตรวจสอบสุขภาพระบบ
```http
GET /api/system/health
```

#### ตรวจสอบสถานะ
```http
GET /health
```

## Response Format

### Success Response
```json
{
  "success": true,
  "data": { ... },
  "message": "Operation completed successfully"
}
```

### Error Response
```json
{
  "error": "Error message here",
  "code": "ERROR_CODE"
}
```

## Data Types

### Device Types
- `light` - หลอดไฟ
- `door` - ประตู
- `sensor` - เซนเซอร์
- `camera` - กล้อง
- `air_conditioner` - แอร์
- `fan` - พัดลม

### Notification Types
- `info` - ข้อมูล
- `warning` - คำเตือน
- `error` - ข้อผิดพลาด
- `success` - สำเร็จ

### Priority Levels
- `low` - ต่ำ
- `normal` - ปกติ
- `high` - สูง
- `urgent` - เร่งด่วน

## Automatic Features

### 1. Auto Notifications
ระบบจะตรวจสอบและแจ้งเตือนอัตโนมัติสำหรับ:
- อุณหภูมิสูงเกิน 35°C
- ความชื้นสูงเกิน 80%
- ประตูเปิดค้างเกิน 30 นาที
- อุปกรณ์ออฟไลน์เกิน 10 นาที

### 2. Scheduled Commands
ระบบจะสร้างคำสั่งตามตารางเวลาโดยอัตโนมัติก่อน 2 นาที

### 3. Device Status Monitoring
ระบบจะตรวจสอบสถานะอุปกรณ์ทุก 5 นาที

## Environment Variables

```bash
# MongoDB Connection
MONGO_URI=mongodb://localhost:27017/smart_home

# API Security
API_KEY=my-secret-key

# Server Configuration
HOST=0.0.0.0
PORT=5000

# Sensor Thresholds
TCRT_THRESHOLD=2000

# Scheduler Configuration
PRECREATE_MINUTES=2
```

## Example Integration

### React Native App
```javascript
// API Service
const API_BASE = 'http://192.168.1.100:5000';
const API_KEY = 'my-secret-key';

const apiCall = async (endpoint, method = 'GET', data = null) => {
  const config = {
    method,
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': API_KEY
    }
  };
  
  if (data) config.body = JSON.stringify(data);
  
  const response = await fetch(`${API_BASE}${endpoint}`, config);
  return response.json();
};

// Usage Examples
const login = (username, password) => 
  apiCall('/api/users/login', 'POST', { username, password });

const getRooms = (userId) => 
  apiCall(`/api/rooms/${userId}`);

const sendCommand = (device_id, room, command) =>
  apiCall('/api/commands', 'POST', { device_id, room, command });
```

### ESP32 Code
```cpp
// ส่งข้อมูลเซนเซอร์
void sendSensorData() {
  HTTPClient http;
  http.begin("http://192.168.1.100:5000/api/sensor");
  http.addHeader("Content-Type", "application/json");
  http.addHeader("x-api-key", "my-secret-key");
  
  String payload = "{\"sensors\":{\"" + roomName + "\":{";
  payload += "\"temp\":" + String(temperature) + ",";
  payload += "\"hum\":" + String(humidity) + ",";
  payload += "\"light_status\":\"" + lightStatus + "\"";
  payload += "}}}";
  
  int httpCode = http.POST(payload);
  http.end();
}

// รับคำสั่ง
void checkCommands() {
  HTTPClient http;
  http.begin("http://192.168.1.100:5000/api/commands/" + deviceId);
  http.addHeader("x-api-key", "my-secret-key");
  
  int httpCode = http.GET();
  if (httpCode == 200) {
    String response = http.getString();
    // Parse JSON และดำเนินการตามคำสั่ง
  }
  http.end();
}
```