# 🔧 ESP32 Motor Troubleshooting Guide

## ปัญหาที่เกิดขึ้น
- Mobile App ส่งคำสั่ง "All candidate hosts failed" -> ✅ **แก้ไขแล้ว** (เพิ่ม timeout)
- Backend รับคำสั่งได้ปกติ -> ✅ **ใช้งานได้**
- ESP32 Motor ไม่ทำงาน -> ❓ **ต้องตรวจสอบ**

## ✅ การแก้ไข Mobile App
1. เพิ่ม `ATTEMPT_TIMEOUT` จาก 400ms เป็น 5000ms
2. แก้ `postCommandForRoom` ใช้ `ATTEMPT_TIMEOUT` แทนของเดิม 800ms

## 🔍 ขั้นตอนการตรวจสอบ ESP32

### 1. ตรวจสอบ Serial Monitor
```bash
# เชื่อมต่อ ESP32 via USB และดู Serial output (115200 baud)
# ควรเห็น messages แบบนี้:
```

```
WiFi connected: ('192.168.1.XXX', '255.255.255.0', '192.168.1.1', '8.8.8.8')
Servo PWM initialized on pin 2
MongoDB connected!
Polling for commands: http://192.168.1.198:5000/api/commands/esp32-01
Received commands: {'FrontDoor': 'open'}
FrontDoor: starting 360° OPEN rotation
```

### 2. คำสั่งที่ทดสอบแล้ว (ผ่าน API)
✅ **Open**: `{"device_id":"esp32-01","room":"FrontDoor","command":"open"}`
✅ **Close**: `{"device_id":"esp32-01","room":"FrontDoor","command":"close"}`
✅ **Stop**: `{"device_id":"esp32-01","room":"FrontDoor","command":"stop"}`

### 3. สาเหตุที่เป็นไปได้

#### A. ESP32 ไม่ได้เชื่อมต่อ WiFi
- ตรวจสอบ SSID และ Password ใน `main.py`
- ตรวจสอบ signal strength

#### B. ESP32 ไม่ Poll commands
- ตรวจสอบ SERVER_IP ใน `main.py` = "192.168.1.198" 
- ตรวจสอบ API_KEY = "my-secret-key"

#### C. Servo ไม่ได้เชื่อมต่อถูกต้อง
- ตรวจสอบ GPIO2 connection
- ตรวจสอบ 5V power supply
- ตรวจสอบ Common ground

#### D. Servo State Management Bug (แก้ไขแล้ว)
- `last_servo_state` ไม่ reset -> แก้แล้วใน `main.py`

## 🧪 การทดสอบ Manual

### Test 1: ส่งคำสั่ง Emergency Stop
```bash
Invoke-WebRequest -Uri "http://192.168.1.198:5000/api/commands" -Method POST -Headers @{"x-api-key"="my-secret-key"; "Content-Type"="application/json"} -Body '{"device_id":"esp32-01","room":"FrontDoor","command":"stop"}'
```

### Test 2: ส่งคำสั่ง Open (หลัง Stop)
```bash
Invoke-WebRequest -Uri "http://192.168.1.198:5000/api/commands" -Method POST -Headers @{"x-api-key"="my-secret-key"; "Content-Type"="application/json"} -Body '{"device_id":"esp32-01","room":"FrontDoor","command":"open"}'
```

### Test 3: ตรวจสอบ Command queue
```bash
Invoke-WebRequest -Uri "http://192.168.1.198:5000/api/commands/esp32-01" -Method GET -Headers @{"x-api-key"="my-secret-key"}
```

## 🔧 สิ่งที่ต้องทำต่อไป

1. **ตรวจสอบ ESP32 Serial Output** 
   - เชื่อมต่อ USB และเปิด Serial Monitor (115200 baud)
   - ดูว่า ESP32 รับ commands หรือไม่

2. **ทดสอบ Mobile App หลังแก้ไข**
   - Rebuild และทดสอบ door control ใหม่
   - ควรไม่มี "All candidate hosts failed" แล้ว

3. **ตรวจสอบ Hardware Connection**
   - GPIO2 → Servo Signal (Orange/Yellow)
   - 5V PSU → Servo VCC (Red)
   - Common GND between ESP32 and Servo PSU

4. **Upload ไฟล์ใหม่ (หากจำเป็น)**
   - `main.py` ที่แก้ไข servo state management แล้ว
   - ตรวจสอบว่า ESP32 restart หลัง upload

---

## 📝 **Next Steps**
1. กด **Stop** ผ่าน API เพื่อ reset servo state
2. ทดสอบ Mobile App door control (หลังแก้ timeout)
3. เช็ค ESP32 Serial Monitor หากยัง servo ไม่ทำงาน