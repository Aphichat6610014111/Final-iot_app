# 🔧 ESP32 Configuration Update Guide

## 📋 ไฟล์ที่อัปเดตแล้ว: `main.py`

### ✅ การเปลี่ยนแปลง:
```python
# Configuration ใน main.py
SERVER_IP = "192.168.1.198"    # ✅ อัปเดตแล้ว ตรงกับ Mobile App
```

---

## 🔄 Sync การตั้งค่า Network ทั้งระบบ

### **1. Mobile App (`services/config.js`):**
```javascript
const CONFIG = {
  BACKEND_IP: '192.168.1.198', // ✅ ตรงกัน
  BACKEND_PORT: '5000',
};
```

### **2. ESP32 Firmware (`main.py`):**
```python
SERVER_IP = "192.168.1.198"    # ✅ ตรงกัน
SERVER_PORT = 5000
```

### **3. Backend Server:**
```javascript
// server.js - Listen on all interfaces
const HOST = '0.0.0.0';        # ✅ รับการเชื่อมต่อจากทุก IP
const PORT = 5000;
```

---

## 🌐 Network Architecture

```
📱 Mobile App (React Native)
    ↓ API calls
🖥️  Backend Server (192.168.1.198:5000)
    ↓ API endpoints  
🔌 ESP32 Device
```

### **การเชื่อมต่อ:**
- **Mobile App** → Backend: `http://192.168.1.198:5000/api/*`
- **ESP32** → Backend: `http://192.168.1.198:5000/api/sensor`
- **ESP32** ← Backend: `http://192.168.1.198:5000/api/commands/{device_id}`

---

## 📡 ESP32 API Endpoints ที่ใช้

### **1. Send Sensor Data:**
```python
# POST /api/sensor
url = "http://192.168.1.198:5000/api/sensor"
headers = {"x-api-key": "my-secret-key"}
payload = {
    "device_id": "esp32-01",
    "sensors": {
        "Bedroom": {"temp": 25.5, "hum": 60, "light_status": "off"},
        "Living Room": {"temp": 26.0, "hum": 55, "light_status": "on"},
        "Kitchen": {"temp": 24.8, "hum": 65, "light_status": "off"},
        "Door/Object": {"tcrt_value": 1500, "distance_cm": 45.2}
    }
}
```

### **2. Poll Commands:**
```python
# GET /api/commands/esp32-01
url = "http://192.168.1.198:5000/api/commands/esp32-01"
headers = {"x-api-key": "my-secret-key"}

# Response example:
{
    "commands": {
        "Living Room": "on",    # Room-based control
        "Kitchen": "off", 
        "FrontDoor": "open",   # Servo control
        "6": "on",             # Legacy numeric control
        "7": "off"
    }
}
```

---

## ⚙️ ESP32 Hardware Mapping

### **Room Light Control:**
```python
ROOM_TO_RELAY = {
    'living room': 6,    # GPIO 13 → relay_bulb_6
    'kitchen': 7,        # GPIO 14 → relay_bulb_7  
    'bedroom': 8,        # GPIO 15 → relay_bulb_8
}
```

### **Sensor Mapping:**
```python
dht_sensors = {
    "Bedroom": dht.DHT11(Pin(19)),      # DHT11 on GPIO 19
    "Living Room": dht.DHT11(Pin(23)),  # DHT11 on GPIO 23
    "Kitchen": dht.DHT11(Pin(4)),       # DHT11 on GPIO 4
}

# Ultrasonic Sensor
trig = Pin(5, Pin.OUT)    # Trigger on GPIO 5
echo = Pin(18, Pin.IN)    # Echo on GPIO 18

# TCRT5000 IR Sensor
tcrt = ADC(Pin(34))       # Analog read on GPIO 34

# Servo Motor (Front Door)
SERVO_PIN = 2             # PWM on GPIO 2
```

### **LED Indicators:**
```python
led_system = Pin(25, Pin.OUT)      # Power indicator
led_alert = Pin(26, Pin.OUT)       # Sensor alert  
led_ultrasonic = Pin(27, Pin.OUT)  # Ultrasonic trigger
led_reserved = Pin(32, Pin.OUT)    # Network/TCRT status
led_door = Pin(33, Pin.OUT)        # Door status
```

---

## 🔧 การอัปเดต IP เมื่อเปลี่ยนเครือข่าย

### **1. หา IP ใหม่:**
```powershell
# Windows Command
ipconfig | findstr IPv4

# ผลลัพธ์ตัวอย่าง:
# IPv4 Address. . . . . . . . . . . : 192.168.1.XXX
```

### **2. อัปเดตไฟล์ทั้งหมด:**

#### **Mobile App:**
```javascript
// services/config.js
const CONFIG = {
  BACKEND_IP: '192.168.1.XXX', // ← เปลี่ยนตรงนี้
  BACKEND_PORT: '5000',
};
```

#### **ESP32 Firmware:**
```python
# main.py
SERVER_IP = "192.168.1.XXX"    # ← เปลี่ยนตรงนี้
```

### **3. Deploy การเปลี่ยนแปลง:**

#### **Backend Server:**
```bash
# ไม่ต้องเปลี่ยนอะไร - รับ connection จากทุก IP
cd d:\smart-home-backend
node server.js
```

#### **Mobile App:**
```bash
# Reload app หลังเปลี่ยน config
cd d:\smart_homeApp
npx expo start
```

#### **ESP32:**
```python
# Upload main.py ใหม่ไปยัง ESP32
# หรือ restart ESP32 หากใช้ WIFI_SSID เดียวกัน
```

---

## 🧪 การทดสอบการเชื่อมต่อ

### **1. ทดสอบ Backend:**
```powershell
# Health check
curl http://192.168.1.198:5000/health

# ผลลัพธ์ควรได้:
# {"status":"ok","time":"2025-10-01T..."}
```

### **2. ทดสอบ ESP32 Connection:**
```python
# ใน ESP32 Serial Monitor ควรเห็น:
# Connecting attempt 1 to Somphit_2.4G
# WiFi connected: ('192.168.1.XXX', '255.255.255.0', '192.168.1.1', '192.168.1.1')
# Sending HTTP POST to: http://192.168.1.198:5000/api/sensor
# HTTP POST attempt 1 -> status: 200
```

### **3. ทดสอบ Mobile App:**
```javascript
// Console logs ควรเห็น:
// 🔍 Platform Info: {apiUrl: "http://192.168.1.198:5000"}
// ✅ Network connection successful  
// 📡 API Request: POST http://192.168.1.198:5000/api/users/login
// ✅ Response Status: 200
```

---

## 🚨 Troubleshooting

### **ESP32 ไม่เชื่อมต่อได้:**
```python
# ตรวจสอบ WiFi credentials ใน main.py
WIFI_SSID = "Your_Network_Name"
WIFI_PASSWORD = "Your_Password"

# ตรวจสอบ SERVER_IP
SERVER_IP = "192.168.1.198"  # ต้องเป็น IP ของเครื่อง Backend
```

### **Mobile App Network Error:**
```javascript
// ตรวจสอบ config.js
const CONFIG = {
  BACKEND_IP: '192.168.1.198', // ต้องตรงกับ ESP32
};
```

### **Backend ไม่รับ Connection:**
```javascript
// ตรวจสอบ server.js
const HOST = '0.0.0.0';  // ต้องเป็น 0.0.0.0 (ไม่ใช่ localhost)
```

---

## ✅ สรุป

**การอัปเดต IP Address ครบถ้วน:**
- ✅ **ESP32 main.py**: `SERVER_IP = "192.168.1.198"`
- ✅ **Mobile App config.js**: `BACKEND_IP: '192.168.1.198'`  
- ✅ **Backend server.js**: `HOST = '0.0.0.0'` (รับทุก IP)

**Network Architecture พร้อมใช้งาน:**
- 📱 Mobile App ↔ 🖥️ Backend Server ↔ 🔌 ESP32 Device
- ทั้งหมดใช้ IP เดียวกัน: `192.168.1.198:5000`

**🎉 ระบบพร้อม Deploy และใช้งานครบทุก Component แล้ว!**