# 🔧 Network Configuration Fix

## 🚨 ปัญหา: Network request failed

### สาเหตุ:
Mobile App (Expo) ไม่สามารถเข้าถึง `localhost:5000` ได้เพราะมันรันใน emulator/simulator

### ✅ วิธีแก้ไข:

#### **1. อัปเดต API_BASE_URL (ทำแล้ว)**
ไฟล์: `services/apiService.js`
```javascript
// ✅ อัปเดตแล้วเป็น IP จริงของเครื่อง
const API_BASE_URL = 'http://192.168.1.198:5000';
```

#### **2. ตรวจสอบ Backend Server รันอยู่**
```powershell
# Terminal 1: รัน Backend
cd d:\smart-home-backend
node server.js

# ควรเห็น:
# Server listening on http://0.0.0.0:5000 (accessible from LAN)
# MongoDB connected!
```

#### **3. ทดสอบการเชื่อมต่อ**
```powershell
# ทดสอบ Health Check
curl http://192.168.1.198:5000/health

# ควรได้ผลลัพธ์:
# {"status":"ok","time":"2025-10-01T..."}
```

---

## 🔄 Alternative Configurations

### **หากยังไม่ทำงาน ลองเปลี่ยน URL:**

```javascript
// ใน apiService.js

// Option 1: สำหรับ Android Emulator
const API_BASE_URL = 'http://10.0.2.2:5000';

// Option 2: สำหรับ iOS Simulator  
const API_BASE_URL = 'http://localhost:5000';

// Option 3: สำหรับ Expo Web
const API_BASE_URL = 'http://localhost:5000';

// Option 4: สำหรับ Physical Device (same network)
const API_BASE_URL = 'http://192.168.1.198:5000';
```

### **Dynamic Configuration:**
```javascript
// Auto-detect environment
import { Platform } from 'react-native';
import Constants from 'expo-constants';

const getApiBaseUrl = () => {
  if (Constants.isDevice) {
    // Physical device - use computer's IP
    return 'http://192.168.1.198:5000';
  } else if (Platform.OS === 'android') {
    // Android emulator
    return 'http://10.0.2.2:5000';
  } else if (Platform.OS === 'ios') {
    // iOS simulator
    return 'http://localhost:5000';
  } else {
    // Web
    return 'http://localhost:5000';
  }
};

const API_BASE_URL = getApiBaseUrl();
```

---

## 🛠️ Debugging Steps

### **1. ตรวจสอบ Network Connection**
```javascript
// ใน LoginScreen.js - เพิ่ม network debugging
const handleLogin = async () => {
  try {
    // Test basic connectivity first
    console.log('🔍 Testing network connectivity...');
    const testResponse = await fetch('http://192.168.1.198:5000/health');
    console.log('✅ Network test successful:', testResponse.status);
    
    // Continue with login...
  } catch (error) {
    console.error('❌ Network test failed:', error);
  }
};
```

### **2. Expo Development Server**
```bash
# รัน Expo ใน tunnel mode หากมีปัญหา network
npx expo start --tunnel

# หรือใช้ localhost tunneling
npx expo start --localhost
```

### **3. Firewall Check**
```powershell
# อนุญาต Port 5000 ใน Windows Firewall
New-NetFirewallRule -DisplayName "Smart Home API" -Direction Inbound -Protocol TCP -LocalPort 5000 -Action Allow
```

---

## 📱 Platform-Specific Solutions

### **Android Emulator:**
```javascript
// Android Emulator ใช้ 10.0.2.2 เพื่อเข้าถึง localhost
const API_BASE_URL = 'http://10.0.2.2:5000';
```

### **iOS Simulator:**
```javascript
// iOS Simulator สามารถใช้ localhost ได้
const API_BASE_URL = 'http://localhost:5000';
```

### **Physical Device:**
```javascript
// Physical device ต้องใช้ IP ของเครื่องคอม
const API_BASE_URL = 'http://192.168.1.198:5000';

// ตรวจสอบว่าอยู่ WiFi เดียวกัน
// เครื่องคอม: 192.168.1.198
// มือถือ: 192.168.1.xxx (ต้องเป็น subnet เดียวกัน)
```

---

## 🔧 Quick Fix Commands

### **หา IP ใหม่หากเปลี่ยนเครือข่าย:**
```powershell
# หา IP address ปัจจุบัน
ipconfig | findstr IPv4

# ทดสอบ API
curl http://YOUR_NEW_IP:5000/health
```

### **อัปเดต apiService.js:**
```javascript
// แก้ไขบรรทัดนี้ใน services/apiService.js
const API_BASE_URL = 'http://YOUR_NEW_IP:5000';
```

---

## ✅ สรุปการแก้ไข

**ทำแล้ว:**
- ✅ อัปเดต API_BASE_URL เป็น IP จริง: `192.168.1.198:5000`
- ✅ เพิ่ม Enhanced error logging
- ✅ ทดสอบ Backend API ทำงานได้

**ผลลัพธ์:**
- Backend Server: ✅ ทำงานบน `http://192.168.1.198:5000`
- Health Check: ✅ ตอบกลับปกติ  
- Login API: ✅ พร้อมใช้งาน

**🚀 ตอนนี้ Mobile App ควรเชื่อมต่อได้แล้ว!**

หากยังมีปัญหา ลองเปลี่ยนเป็น:
1. `http://10.0.2.2:5000` (Android Emulator)
2. `http://localhost:5000` (iOS Simulator)
3. ตรวจสอบ Firewall settings
4. ตรวจสอบว่าอยู่ WiFi เดียวกัน