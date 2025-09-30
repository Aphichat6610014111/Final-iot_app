# 🚀 Smart Home System - การรันระบบ

## 📋 ไฟล์คำสั่งที่สร้างให้แล้ว

### 🎯 **ไฟล์หลัก - เริ่มทุกอย่าง**
```
START_SMART_HOME.bat
```
**วิธีใช้**: Double-click เพื่อเปิดเมนูเลือกส่วนที่ต้องการรัน

---

### 📡 Command queue (HTTP)
The backend exposes an HTTP command queue. Devices should poll the server for commands at:

```
GET /api/device/:id/commands  -> returns queued commands for device (requires x-api-key header)
POST /api/device/:id/action  -> enqueue a command for the device (from app or other clients)
```
Example command payload:

```json
{ "action": "on", "room": "living_room", "brightness": 80 }
```

### 🏠 **Backend Server** 
```
RUN_BACKEND.bat
```
-- เริ่ม Node.js server บน port 5000
-- API endpoints สำหรับไฟและเซนเซอร์

### 🔧 **ESP32 Code Upload**
```
RUN_ESP32_UPLOAD.bat
```
- Upload main.py ไป ESP32
- Auto-detect COM ports
- Reset ESP32 หลัง upload

### 📱 **Mobile App**
```
RUN_MOBILE_APP.bat  
```
- เริ่ม React Native development server
- Scan QR code ด้วย Expo Go
- รันหลังจาก backend พร้อมแล้ว

---

## 🎮 **วิธีการรันระบบ**

### 🚀 **แบบง่าย - รันทั้งหมด**
```bash
# Double-click ไฟล์นี้
START_SMART_HOME.bat
```
เลือก `5. Auto Start All` จะเปิดทุกอย่างให้อัตโนมัติ

### 🔧 **แบบแยกขั้นตอน**
```bash
# 1. เริ่ม Backend Server  
RUN_BACKEND.bat

# 2. Upload ESP32 Code
RUN_ESP32_UPLOAD.bat

# 3. เริ่ม Mobile App
RUN_MOBILE_APP.bat
```

---

## ✅ **สิ่งที่ต้องเช็คก่อนรัน**

### 📋 **Requirements**
- ✅ Node.js ติดตั้งแล้ว
- ✅ Python + ampy สำหรับ ESP32
- ✅ ESP32 เสียบ USB (COM port)
- ✅ Network เชื่อมต่อ WiFi เดียวกัน

### 🌐 **Network Setup**  
```
Computer IP: 192.168.1.172  ✅ (อัปเดตแล้ว)
ESP32 IP:    192.168.1.155  (จะได้หลัง connect WiFi)
```

---

## 🎯 **ผลลัพธ์ที่คาดหวัง**

### 📡 **Command queue**
```
Devices should poll GET /api/device/:id/commands to receive queued commands.
```

### 🏠 **Backend Server**
```
🚀 Smart Home Backend Server
💡 Light Control APIs: /api/room/:room/lights/control
📊 Memory monitoring: /api/system/memory
Server running on port 5000
```

### 🔧 **ESP32 Output**
```
Light system: 3/3 lights initialized
Polling server for commands at http://<server_ip>:5000/api/device/<id>/commands
```

### 📱 **Mobile App**
```
Metro waiting on exp://192.168.1.172:19000
QR Code แสดงสำหรับ Expo Go
```

---

## 🏆 **Smart Home System พร้อมใช้งาน!**

หลังรันทุกอย่างเสร็จ คุณจะสามารถ:
- 📱 เปิดแอพควบคุมไฟจากมือถือ
- 💡 ปรับความสว่าง 3 ห้อง (Living Room, Bedroom, Kitchen)  
- 📊 ดูข้อมูลเซนเซอร์แบบ real-time
-- ควบคุมผ่าน HTTP command-queue (POST /api/device/:id/action)

**ขั้นตอนต่อไป**: Double-click `START_SMART_HOME.bat` และเลือก "Auto Start All" ! 🚀