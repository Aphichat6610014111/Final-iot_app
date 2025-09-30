# 🚀 Universal Smart Home App

แอปสมาร์ทโฮมที่รองรับทุกแพล็ตฟอร์มและทุกขนาดหน้าจอ - ไม่มีข้อจำกัดขั้นต่ำ!

## ✨ คุณสมบัติหลัก

- ✅ **รองรับทุกขนาดหน้าจอ** ตั้งแต่ 320px ขึ้นไป (iPhone SE, Android Small)
- ✅ **ไม่มีขีดจำกัดขั้นต่ำ** - ใช้งานได้บนอุปกรณ์ใดก็ได้
- ✅ **Auto-adaptive Layout** - ปรับเลย์เอาต์อัตโนมัติ
- ✅ **Cross-platform Compatible** - iOS, Android, Web, Desktop
- ✅ **Door Control System** - ควบคุมประตูผ่าน ESP32
- ✅ **Responsive Grid System** - 1-5 columns ตามขนาดหน้าจอ

## 🛠 การติดตั้งและใช้งาน

### การติดตั้ง
```powershell
cd d:\smart_homeApp
npm install
```

### การรัน
```powershell
# Web
npm run web

# iOS Simulator  
npm run ios

# Android Emulator
npm run android

# Start development server
npm start
```

## 📱 รองรับอุปกรณ์

| อุปกรณ์ | ขนาดหน้าจอ | Columns | สถานะ |
|---------|------------|---------|--------|
| iPhone SE | 320×568px | 1 | ✅ รองรับ |
| Android Small | 360×640px | 1-2 | ✅ รองรับ |
| iPhone 11+ | 375×812px+ | 2 | ✅ รองรับ |
| iPad | 768×1024px | 2-3 | ✅ รองรับ |
| Desktop | 1024×768px+ | 3-4 | ✅ รองรับ |
| Large Desktop | 1920×1080px+ | 5 | ✅ รองรับ |

3. Run the app

```powershell
npm start
```

Open in Expo Go (real device) or an emulator. For Android emulator use `10.0.2.2:5000` mapping; for a physical device use your PC's LAN IP.

Features
- Dashboard: shows sensor cards for `Living Room`, `Kitchen`, `Bedroom`, and `Door/Object` in fixed order.
- Alerts: temp/hum thresholds show visual alerts (🔥 / ⚠️) when exceeded. Door shows 🚨 when open.
- Polling: app polls backend every 5 seconds (configurable via Settings). Also provides a Refresh button.
- Door Control: `DoorControl` screen calls `postDoor()` which POSTs to `/api/sensor/door`.
- Settings: set `API Key`, refresh interval, TCRT/Temp/Hum thresholds (persisted in AsyncStorage).

Backend JSON
- The app expects the backend to expose `GET /api/sensor/latest` which returns an array of documents with fields like:

```json
[
	{ "room": "Living Room", "temp": 28.5, "hum": 65, "timestamp": "2025-09-25T02:00:00Z" },
	{ "room": "Door/Object", "tcrt_value": 2100, "ultrasonic_cm": 45.2, "door_status": "Open", "timestamp": "2025-09-25T02:00:00Z" }
]
```

The app will transform the array into a frontend-friendly object containing `device_id`, `ts`, and `sensors`.

Testing
- Verify backend health: `http://<host>:5000/health`
- Verify latest data: `http://<host>:5000/api/sensor/latest`
- In Settings set the correct API key then use Dashboard to observe cards and alerts.
- Use Door Control toggle to POST to `POST /api/sensor/door` and confirm backend receives the request.

Notes & Next steps
- History graphs are placeholder; I can add `victory-native` charts to show historical temperature/humidity/distance.
- Styling is simple; if you want NativeBase or Tailwind we can integrate it and add Dark Mode support.

