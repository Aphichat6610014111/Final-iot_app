# API Testing Examples

## 1. Start the Server
```bash
cd d:\smart-home-backend
npm start
# หรือ
node server.js
```

## 2. Test Health Check (PowerShell)
```powershell
# ตรวจสอบสถานะเซิร์ฟเวอร์
Invoke-RestMethod -Uri "http://localhost:5000/health" -Method Get

# ตรวจสอบสุขภาพระบบ
Invoke-RestMethod -Uri "http://localhost:5000/api/system/health" -Method Get
```

## 3. User Registration & Login (PowerShell)
```powershell
# สมัครสมาชิก
$registerData = @{
    username = "testuser"
    email = "test@example.com"
    password = "password123"
    firstName = "Test"
    lastName = "User"
} | ConvertTo-Json

Invoke-RestMethod -Uri "http://localhost:5000/api/users/register" -Method Post -Body $registerData -ContentType "application/json"

# เข้าสู่ระบบ
$loginData = @{
    username = "testuser"
    password = "password123"
} | ConvertTo-Json

$loginResponse = Invoke-RestMethod -Uri "http://localhost:5000/api/users/login" -Method Post -Body $loginData -ContentType "application/json"
$userId = $loginResponse.user._id
Write-Host "User ID: $userId"
```

## 4. Room Management (PowerShell)
```powershell
# สร้างห้อง
$roomData = @{
    name = "ห้องทดสอบ"
    description = "ห้องสำหรับทดสอบระบบ"
    icon = "test"
    color = "#FF6B6B"
    userId = $userId
} | ConvertTo-Json

$roomResponse = Invoke-RestMethod -Uri "http://localhost:5000/api/rooms" -Method Post -Body $roomData -ContentType "application/json"
$roomId = $roomResponse.room._id

# ดูห้องทั้งหมด
Invoke-RestMethod -Uri "http://localhost:5000/api/rooms/$userId" -Method Get
```

## 5. Device Management (PowerShell)
```powershell
# เพิ่มอุปกรณ์
$deviceData = @{
    deviceId = "ESP32_TEST_001"
    name = "หลอดไฟทดสอบ"
    type = "light"
    room = "ห้องทดสอบ"
    roomId = $roomId
    userId = $userId
} | ConvertTo-Json

Invoke-RestMethod -Uri "http://localhost:5000/api/devices" -Method Post -Body $deviceData -ContentType "application/json"

# ดูอุปกรณ์ทั้งหมด
Invoke-RestMethod -Uri "http://localhost:5000/api/devices/$userId" -Method Get
```

## 6. Send Commands (PowerShell)
```powershell
# ส่งคำสั่งควบคุมอุปกรณ์
$commandData = @{
    device_id = "ESP32_TEST_001"
    room = "ห้องทดสอบ"
    command = "on"
} | ConvertTo-Json

$headers = @{
    "Content-Type" = "application/json"
    "x-api-key" = "my-secret-key"
}

Invoke-RestMethod -Uri "http://localhost:5000/api/commands" -Method Post -Body $commandData -Headers $headers

# ตรวจสอบคำสั่ง (สำหรับอุปกรณ์)
$headers = @{ "x-api-key" = "my-secret-key" }
Invoke-RestMethod -Uri "http://localhost:5000/api/commands/ESP32_TEST_001" -Method Get -Headers $headers
```

## 7. Send Sensor Data (PowerShell)
```powershell
# ส่งข้อมูลเซนเซอร์ (จำลองการส่งจาก ESP32)
$sensorData = @{
    sensors = @{
        "ห้องทดสอบ" = @{
            temp = 26.5
            hum = 65.2
            light_status = "on"
        }
    }
} | ConvertTo-Json -Depth 3

$headers = @{
    "Content-Type" = "application/json"
    "x-api-key" = "my-secret-key"
}

Invoke-RestMethod -Uri "http://localhost:5000/api/sensor" -Method Post -Body $sensorData -Headers $headers

# ดูข้อมูลเซนเซอร์ล่าสุด
Invoke-RestMethod -Uri "http://localhost:5000/api/sensor/latest" -Method Get
```

## 8. Schedule Management (PowerShell)
```powershell
# สร้างตารางเวลา
$scheduleData = @{
    device_id = "ESP32_TEST_001"
    room = "ห้องทดสอบ"
    time = "18:30"
    state = "on"
    days = @(1, 2, 3, 4, 5)  # จันทร์-ศุกร์
    enabled = $true
} | ConvertTo-Json

$headers = @{
    "Content-Type" = "application/json"
    "x-api-key" = "my-secret-key"
}

Invoke-RestMethod -Uri "http://localhost:5000/api/schedules" -Method Post -Body $scheduleData -Headers $headers

# ดูตารางเวลาของอุปกรณ์
Invoke-RestMethod -Uri "http://localhost:5000/api/schedules/ESP32_TEST_001" -Method Get -Headers $headers
```

## 9. Scene Management (PowerShell)
```powershell
# สร้างซีน
$sceneData = @{
    name = "โหมดนอน"
    description = "ปิดไฟทั้งหมด"
    icon = "moon"
    userId = $userId
    devices = @(
        @{
            deviceId = "ESP32_TEST_001"
            room = "ห้องทดสอบ"
            state = "off"
        }
    )
} | ConvertTo-Json -Depth 3

$sceneResponse = Invoke-RestMethod -Uri "http://localhost:5000/api/scenes" -Method Post -Body $sceneData -ContentType "application/json"
$sceneId = $sceneResponse.scene._id

# เรียกใช้ซีน
$headers = @{ "x-api-key" = "my-secret-key" }
Invoke-RestMethod -Uri "http://localhost:5000/api/scenes/$sceneId/execute" -Method Post -Headers $headers

# ดูซีนทั้งหมด
Invoke-RestMethod -Uri "http://localhost:5000/api/scenes/$userId" -Method Get
```

## 10. Notifications (PowerShell)
```powershell
# สร้างการแจ้งเตือน
$notificationData = @{
    userId = $userId
    title = "การแจ้งเตือนทดสอบ"
    message = "นี่คือข้อความทดสอบ"
    type = "info"
    priority = "normal"
} | ConvertTo-Json

Invoke-RestMethod -Uri "http://localhost:5000/api/notifications" -Method Post -Body $notificationData -ContentType "application/json"

# ดูการแจ้งเตือน
Invoke-RestMethod -Uri "http://localhost:5000/api/notifications/$userId" -Method Get
```

## 11. Dashboard Data (PowerShell)
```powershell
# ดูข้อมูลแดชบอร์ด
Invoke-RestMethod -Uri "http://localhost:5000/api/dashboard/$userId" -Method Get

# ดูสถิติ
Invoke-RestMethod -Uri "http://localhost:5000/api/statistics/$userId" -Method Get
```

## 12. Search (PowerShell)
```powershell
# ค้นหาข้อมูล
Invoke-RestMethod -Uri "http://localhost:5000/api/search?q=ทดสอบ&userId=$userId" -Method Get
```

## Complete Test Script (PowerShell)
```powershell
# Complete API Test Script
Write-Host "=== Smart Home Backend API Test ===" -ForegroundColor Green

try {
    # 1. Health Check
    Write-Host "1. Testing Health Check..." -ForegroundColor Yellow
    $health = Invoke-RestMethod -Uri "http://localhost:5000/health" -Method Get
    Write-Host "✓ Server Status: $($health.status)" -ForegroundColor Green

    # 2. User Registration
    Write-Host "2. Testing User Registration..." -ForegroundColor Yellow
    $registerData = @{
        username = "testuser_$(Get-Date -Format 'yyyyMMddHHmmss')"
        email = "test_$(Get-Date -Format 'yyyyMMddHHmmss')@example.com"
        password = "password123"
        firstName = "Test"
        lastName = "User"
    } | ConvertTo-Json

    $userResponse = Invoke-RestMethod -Uri "http://localhost:5000/api/users/register" -Method Post -Body $registerData -ContentType "application/json"
    $userId = $userResponse.user._id
    Write-Host "✓ User Created: $($userResponse.user.username)" -ForegroundColor Green

    # 3. Create Room
    Write-Host "3. Testing Room Creation..." -ForegroundColor Yellow
    $roomData = @{
        name = "ห้องทดสอบ_$(Get-Date -Format 'HHmmss')"
        description = "ห้องสำหรับทดสอบ API"
        icon = "test"
        color = "#FF6B6B"
        userId = $userId
    } | ConvertTo-Json

    $roomResponse = Invoke-RestMethod -Uri "http://localhost:5000/api/rooms" -Method Post -Body $roomData -ContentType "application/json"
    Write-Host "✓ Room Created: $($roomResponse.room.name)" -ForegroundColor Green

    # 4. Send Sensor Data
    Write-Host "4. Testing Sensor Data..." -ForegroundColor Yellow
    $sensorData = @{
        sensors = @{
            $roomResponse.room.name = @{
                temp = 25.5
                hum = 60.0
                light_status = "on"
            }
        }
    } | ConvertTo-Json -Depth 3

    $headers = @{
        "Content-Type" = "application/json"
        "x-api-key" = "my-secret-key"
    }

    Invoke-RestMethod -Uri "http://localhost:5000/api/sensor" -Method Post -Body $sensorData -Headers $headers
    Write-Host "✓ Sensor Data Sent" -ForegroundColor Green

    # 5. Get Dashboard
    Write-Host "5. Testing Dashboard..." -ForegroundColor Yellow
    $dashboard = Invoke-RestMethod -Uri "http://localhost:5000/api/dashboard/$userId" -Method Get
    Write-Host "✓ Dashboard Data Retrieved - Rooms: $($dashboard.summary.totalRooms)" -ForegroundColor Green

    Write-Host "=== All Tests Completed Successfully! ===" -ForegroundColor Green

} catch {
    Write-Host "❌ Error: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "Make sure the server is running on http://localhost:5000" -ForegroundColor Yellow
}
```

## Using curl (Alternative)
```bash
# Health Check
curl http://localhost:5000/health

# Register User
curl -X POST http://localhost:5000/api/users/register \
  -H "Content-Type: application/json" \
  -d '{"username":"testuser","email":"test@example.com","password":"password123"}'

# Send Sensor Data
curl -X POST http://localhost:5000/api/sensor \
  -H "Content-Type: application/json" \
  -H "x-api-key: my-secret-key" \
  -d '{"sensors":{"TestRoom":{"temp":25.5,"hum":60.0,"light_status":"on"}}}'

# Get Latest Sensor Data
curl http://localhost:5000/api/sensor/latest
```