# Smart Home Backend Server

เซิร์ฟเวอร์ Backend สำหรับระบบ Smart Home ที่รองรับการจัดการผู้ใช้ ห้อง อุปกรณ์ IoT การแจ้งเตือน และการควบคุมอัตโนมัติ

## ✨ Features

### 🏠 Core Features
- **User Management** - ระบบจัดการผู้ใช้งาน (สมัครสมาชิก, เข้าสู่ระบบ, โปรไฟล์)
- **Room Management** - จัดการห้องต่างๆ ในบ้าน
- **Device Control** - ควบคุมอุปกรณ์ IoT แบบ Real-time
- **Sensor Monitoring** - ตรวจสอบข้อมูลเซนเซอร์ (อุณหภูมิ, ความชื้น, แสง, ประตู)
- **Schedule System** - ตั้งเวลาการทำงานอัตโนมัติ
- **Scene Management** - สร้างฉากการทำงานแบบกลุ่ม

### 🔔 Smart Features  
- **Auto Notifications** - แจ้งเตือนอัตโนมัติเมื่อมีสถานการณ์ผิดปกติ
- **Device Status Monitoring** - ตรวจสอบสถานะอุปกรณ์แบบ Real-time
- **Historical Data** - เก็บประวัติการใช้งานและข้อมูลเซนเซอร์
- **Search & Filter** - ค้นหาข้อมูลในระบบ
- **Dashboard Analytics** - สถิติและกราฟการใช้งาน

## 🚀 Quick Start

### Prerequisites
- Node.js 16+ 
- MongoDB 4.4+
- npm หรือ yarn

### Installation

1. **Clone repository**
```bash
git clone https://github.com/your-repo/smart-home-backend.git
cd smart-home-backend
```

2. **Install dependencies**
```bash
npm install
```

3. **Setup environment variables**
```bash
cp .env.example .env
```

แก้ไขไฟล์ `.env`:
```env
MONGO_URI=mongodb://localhost:27017/smart_home
API_KEY=your-secret-key-here
PORT=5000
HOST=0.0.0.0
```

4. **Start MongoDB**
```bash
# Using MongoDB Service
sudo systemctl start mongod

# Or using Docker
docker run -d -p 27017:27017 mongo:latest
```

5. **Start the server**
```bash
# Development mode
npm run dev

# Production mode
npm start
```

เซิร์ฟเวอร์จะทำงานที่ `http://localhost:5000`

## 📚 API Documentation

API Documentation ทั้งหมดอยู่ในไฟล์ [API_DOCUMENTATION.md](./API_DOCUMENTATION.md)

### Quick API Overview

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/users/register` | POST | สมัครสมาชิก |
| `/api/users/login` | POST | เข้าสู่ระบบ |
| `/api/rooms/:userId` | GET | ดูห้องทั้งหมด |
| `/api/devices/:userId` | GET | ดูอุปกรณ์ทั้งหมด |
| `/api/commands` | POST | ส่งคำสั่งควบคุมอุปกรณ์ |
| `/api/sensor` | POST | รับข้อมูลเซนเซอร์ |
| `/api/dashboard/:userId` | GET | ข้อมูลแดชบอร์ด |
| `/health` | GET | ตรวจสอบสถานะเซิร์ฟเวอร์ |

## 🔧 Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `MONGO_URI` | MongoDB connection string | `mongodb://localhost:27017/smart_home` |
| `API_KEY` | API key สำหรับป้องกัน endpoints | `my-secret-key` |
| `PORT` | Server port | `5000` |
| `HOST` | Server host | `0.0.0.0` |
| `TCRT_THRESHOLD` | Threshold สำหรับ door sensor | `2000` |
| `PRECREATE_MINUTES` | นาทีที่สร้างคำสั่ง schedule ล่วงหน้า | `2` |

### Security Headers
```javascript
// Required for device communication
headers: {
  'Content-Type': 'application/json',
  'x-api-key': 'your-secret-key'
}
```

## 🧪 Testing

### Run Tests
```bash
# Run all tests
npm test

# Run with coverage
npm run test:coverage

# Run in watch mode
npm run test:watch
```

### Test Coverage
- User Management APIs
- Room & Device Management
- Command & Control System
- Sensor Data Processing
- Notifications & Schedules
- Search & Statistics

## 📱 Integration Examples

### React Native App
```javascript
const API_BASE = 'http://192.168.1.100:5000';

// Login user
const login = async (username, password) => {
  const response = await fetch(`${API_BASE}/api/users/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
  return response.json();
};

// Send device command
const controlDevice = async (deviceId, room, command) => {
  const response = await fetch(`${API_BASE}/api/commands`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': 'your-secret-key'
    },
    body: JSON.stringify({ device_id: deviceId, room, command })
  });
  return response.json();
};
```

### ESP32 Arduino Code
```cpp
#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>

const char* serverURL = "http://192.168.1.100:5000";
const char* apiKey = "your-secret-key";

// Send sensor data
void sendSensorData(float temp, float humidity) {
  HTTPClient http;
  http.begin(String(serverURL) + "/api/sensor");
  http.addHeader("Content-Type", "application/json");
  http.addHeader("x-api-key", apiKey);
  
  StaticJsonDocument<200> doc;
  JsonObject sensors = doc.createNestedObject("sensors");
  JsonObject roomData = sensors.createNestedObject("Living Room");
  roomData["temp"] = temp;
  roomData["hum"] = humidity;
  roomData["light_status"] = digitalRead(LED_PIN) ? "on" : "off";
  
  String payload;
  serializeJson(doc, payload);
  
  int httpCode = http.POST(payload);
  if (httpCode == 200) {
    Serial.println("Data sent successfully");
  }
  http.end();
}

// Check for commands
void checkCommands() {
  HTTPClient http;
  http.begin(String(serverURL) + "/api/commands/ESP32_001");
  http.addHeader("x-api-key", apiKey);
  
  int httpCode = http.GET();
  if (httpCode == 200) {
    String response = http.getString();
    
    StaticJsonDocument<200> doc;
    deserializeJson(doc, response);
    
    JsonObject commands = doc["commands"];
    if (commands.containsKey("Living Room")) {
      String command = commands["Living Room"];
      if (command == "on") {
        digitalWrite(LED_PIN, HIGH);
      } else if (command == "off") {
        digitalWrite(LED_PIN, LOW);
      }
    }
  }
  http.end();
}
```

## 🔄 Auto Systems

### 1. Scheduled Commands
```javascript
// System automatically creates commands 2 minutes before scheduled time
// Schedule format:
{
  "device_id": "ESP32_001",
  "room": "Living Room", 
  "time": "18:30",        // 24-hour format
  "state": "on",
  "days": [1,2,3,4,5],   // Monday-Friday (0=Sunday)
  "enabled": true
}
```

### 2. Auto Notifications
```javascript
// Automatic alerts for:
// - Temperature > 35°C
// - Humidity > 80%
// - Door open > 30 minutes
// - Device offline > 10 minutes

// Example notification:
{
  "title": "🌡️ อุณหภูมิสูงผิดปกติ",
  "message": "อุณหภูมิในห้องนอน สูงถึง 37°C กรุณาตรวจสอบ",
  "type": "warning",
  "priority": "high"
}
```

### 3. Device Health Monitoring
```javascript
// Monitors device status every 5 minutes
// Updates device status: online/offline/error
// Creates notifications for offline devices
```

## 📊 Database Schema

### Collections Overview
- **users** - ข้อมูลผู้ใช้งาน
- **rooms** - ข้อมูลห้อง  
- **devices** - ข้อมูลอุปกรณ์
- **sensordata** - ข้อมูลเซนเซอร์
- **commands** - คำสั่งควบคุมอุปกรณ์
- **schedules** - ตารางเวลาอัตโนมัติ
- **notifications** - การแจ้งเตือน
- **scenes** - ฉากการทำงานแบบกลุ่ม

### Example Documents
```javascript
// User Document
{
  "_id": ObjectId("..."),
  "username": "john_doe",
  "email": "john@example.com", 
  "firstName": "John",
  "lastName": "Doe",
  "preferences": {
    "theme": "dark",
    "notifications": true,
    "language": "th"
  },
  "isActive": true,
  "createdAt": ISODate("...")
}

// Device Document  
{
  "_id": ObjectId("..."),
  "deviceId": "ESP32_001",
  "name": "หลอดไฟหลัก",
  "type": "light",
  "room": "ห้องนอน",
  "userId": ObjectId("..."),
  "status": "online",
  "properties": {
    "state": "on",
    "brightness": 80
  },
  "lastSeen": ISODate("..."),
  "isActive": true
}
```

## 🚨 Troubleshooting

### Common Issues

**1. MongoDB Connection Failed**
```bash
# Check MongoDB status
sudo systemctl status mongod

# Start MongoDB
sudo systemctl start mongod

# Check port 27017
sudo netstat -tulpn | grep 27017
```

**2. API Key Authentication Failed**
```bash
# Verify API key in request headers
curl -H "x-api-key: your-secret-key" http://localhost:5000/api/sensor/latest
```

**3. Device Not Receiving Commands**
```bash
# Check device polling
curl -H "x-api-key: your-secret-key" http://localhost:5000/api/commands/ESP32_001

# Send test command
curl -X POST -H "Content-Type: application/json" -H "x-api-key: your-secret-key" \
  -d '{"device_id":"ESP32_001","room":"Test","command":"on"}' \
  http://localhost:5000/api/commands
```

**4. High Memory Usage**
```javascript
// Check system health
fetch('/api/system/health')
  .then(res => res.json())
  .then(data => console.log(data.memory));
```

### Debug Mode
```bash
# Enable debug logging
DEBUG=* npm start

# Or specific modules
DEBUG=express:* npm start
```

## 📈 Performance

### Optimization Tips
1. **Database Indexing** - สร้าง index สำหรับ fields ที่ query บ่อย
2. **Connection Pooling** - ใช้ connection pool สำหรับ MongoDB
3. **Caching** - cache ข้อมูลที่ไม่เปลี่ยนแปลงบ่อย
4. **Rate Limiting** - จำกัด request rate จาก client
5. **Compression** - เปิด gzip compression

### Monitoring
```javascript
// Health check endpoint
GET /api/system/health

// Response includes:
{
  "status": "healthy",
  "database": { "status": "connected" },
  "uptime": 3600,
  "memory": { "rss": 50000000, "heapUsed": 30000000 }
}
```

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)  
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open Pull Request

## 📄 License

This project is licensed under the ISC License.

## 📞 Support

- **Issues**: [GitHub Issues](https://github.com/your-repo/smart-home-backend/issues)
- **Documentation**: [API Documentation](./API_DOCUMENTATION.md)
- **Email**: support@yourdomain.com