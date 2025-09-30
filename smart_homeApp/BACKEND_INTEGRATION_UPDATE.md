# Smart Home App - Backend Integration Update

## 🔄 การอัปเดตที่ทำ (September 30, 2025)

### ✅ ปัญหาที่แก้ไข:
1. **TextInput Fields ไม่ตรงกับ Backend API Schema**
2. **แอพใช้ AsyncStorage แทน Backend API**
3. **ไม่มี API Service สำหรับจัดการการเชื่อมต่อ**
4. **Validation ไม่ครบถ้วน**
5. **Error Handling ไม่ชัดเจน**

---

## 📱 การเปลี่ยนแปลงใน Mobile App

### **1. LoginScreen.js**

#### **Fields ที่เปลี่ยน:**
```javascript
// เดิม
const [email, setEmail] = useState('');

// ใหม่  
const [username, setUsername] = useState('');
```

#### **API Integration:**
```javascript
// เดิม - ใช้ AsyncStorage
const storedUsers = await AsyncStorage.getItem('registeredUsers');

// ใหม่ - ใช้ Backend API
const result = await apiService.loginUser({
  username: username.trim(),
  password: password,
});
```

#### **Validation:**
- รองรับทั้ง username และ email
- ตรวจสอบความยาว username อย่างน้อย 3 ตัวอักษร
- Error messages ภาษาไทยที่ชัดเจน

### **2. RegisterScreen.js**

#### **Fields ที่เพิ่ม:**
```javascript
const [formData, setFormData] = useState({
  username: '',      // ← ใหม่
  firstName: '',     // ← แยกจาก fullName
  lastName: '',      // ← แยกจาก fullName
  email: '',
  phone: '',
  password: '',
  confirmPassword: '',
});
```

#### **Real-time Availability Check:**
```javascript
const checkAvailability = async (field, value) => {
  const result = await apiService.checkAvailability(field, value);
  return result.success ? result.data.available : true;
};
```

#### **Enhanced Validation:**
- Username: 3-20 ตัวอักษร, รองรับ a-z, A-Z, 0-9, _
- First Name: บังคับกรอก
- Last Name: ไม่บังคับ
- Password: ต้องมีทั้งตัวอักษรและตัวเลข

### **3. ApiService.js (ใหม่)**

สร้างไฟล์ `services/apiService.js` สำหรับจัดการ API calls:

```javascript
import apiService from '../services/apiService';

// ตัวอย่างการใช้งาน
const result = await apiService.registerUser({
  username: 'john_doe',
  email: 'john@example.com',
  password: 'password123',
  firstName: 'John',
  lastName: 'Doe',
  phone: '0812345678'
});
```

---

## 🛠️ API Endpoints ที่ใช้

### **User Management:**
```
POST /api/users/register     - สมัครสมาชิก
POST /api/users/login        - เข้าสู่ระบบ
GET  /api/users/check-availability - ตรวจสอบ username/email
GET  /api/users/profile/:id  - ดูโปรไฟล์
PUT  /api/users/profile/:id  - แก้ไขโปรไฟล์
```

### **Smart Home Features:**
```
GET  /api/rooms/:userId      - ดูห้องทั้งหมด
POST /api/rooms              - สร้างห้องใหม่
GET  /api/devices/:userId    - ดูอุปกรณ์ทั้งหมด
POST /api/commands           - ส่งคำสั่งควบคุม (ต้องใช้ API Key)
GET  /api/dashboard/:userId  - ข้อมูลแดชบอร์ด
```

---

## 🔧 การตั้งค่า

### **1. Backend Configuration:**
```javascript
// ApiService.js
const API_BASE_URL = 'http://localhost:5000'; // เปลี่ยนเป็น IP จริง
const API_KEY = 'my-secret-key';
```

### **2. สำหรับ Development (เครื่อง Local):**
```javascript
const API_BASE_URL = 'http://192.168.1.100:5000'; // IP ของเครื่องคอม
```

### **3. สำหรับ Production:**
```javascript
const API_BASE_URL = 'https://your-domain.com'; // Domain จริง
```

---

## 📋 Schema Mapping

### **Mobile App ↔ Backend API:**

| Mobile Field | Backend Field | Type | Required | Validation |
|--------------|---------------|------|----------|------------|
| `username` | `username` | String | ✅ | 3-20 chars, a-z A-Z 0-9 _ |
| `firstName` | `firstName` | String | ✅ | Min 2 chars |
| `lastName` | `lastName` | String | ❌ | Min 2 chars (if provided) |
| `email` | `email` | String | ✅ | Valid email format |
| `phone` | `phone` | String | ✅ | 10 digits |
| `password` | `password` | String | ✅ | Min 6 chars, alphanumeric |

---

## 🧪 การทดสอบ

### **1. ทดสอบ Backend API:**
```powershell
cd d:\smart-home-backend
node server.js
```

### **2. ทดสอบการสมัครสมาชิก:**
```powershell
# ใน PowerShell
$userData = @{
    username = "testuser123"
    email = "test@example.com"
    password = "password123"
    firstName = "Test"
    lastName = "User"
    phone = "0812345678"
} | ConvertTo-Json

Invoke-RestMethod -Uri "http://localhost:5000/api/users/register" -Method Post -Body $userData -ContentType "application/json"
```

### **3. ทดสอบการเข้าสู่ระบบ:**
```powershell
$loginData = @{
    username = "testuser123"
    password = "password123"
} | ConvertTo-Json

Invoke-RestMethod -Uri "http://localhost:5000/api/users/login" -Method Post -Body $loginData -ContentType "application/json"
```

---

## 🔥 Features ที่พร้อมใช้งาน

### **✅ User Management:**
- [x] สมัครสมาชิก (แบบใหม่)
- [x] เข้าสู่ระบบ (รองรับ username/email)
- [x] ตรวจสอบ username/email ซ้ำ
- [x] บันทึกข้อมูลลง MongoDB
- [x] Validation ครบถ้วน
- [x] Error handling ภาษาไทย

### **🔄 Smart Home (พร้อม API):**
- [x] Room Management
- [x] Device Control
- [x] Sensor Monitoring
- [x] Schedule System
- [x] Scene Management
- [x] Notifications
- [x] Dashboard & Analytics

---

## 🚀 Next Steps

1. **อัปเดต IP Address:**
   - แก้ไข `API_BASE_URL` ในไฟล์ `apiService.js`
   - ใส่ IP ของเครื่องที่รัน Backend

2. **Test ใน Mobile App:**
   - รันแอพใน Expo/React Native
   - ทดสอบสมัครสมาชิกและเข้าสู่ระบบ

3. **เชื่อมต่อฟีเจอร์อื่น:**
   - Room Management
   - Device Control
   - Dashboard

4. **Production Ready:**
   - ตั้งค่า HTTPS
   - ใช้ JWT Authentication
   - Rate Limiting

---

## ⚠️ สิ่งที่ต้องระวัง

1. **Network Security:**
   - API Key ควรเก็บใน environment variables
   - ใช้ HTTPS ใน production

2. **Error Handling:**
   - ตรวจสอบ network connectivity
   - Handle timeout scenarios

3. **Data Validation:**
   - Client-side + Server-side validation
   - Sanitize user inputs

---

## 📞 Support

หากพบปัญหาในการใช้งาน:

1. ตรวจสอบ Backend server ทำงานหรือไม่: `http://localhost:5000/health`
2. ตรวจสอบ Network connection
3. ดู Console logs ใน Mobile App
4. ตรวจสอบ MongoDB connection

**ตอนนี้ระบบพร้อมใช้งานแล้ว! 🎉**