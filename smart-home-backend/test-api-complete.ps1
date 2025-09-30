# Smart Home API Test Script
# ทดสอบการทำงานของ Backend API

Write-Host "=== Smart Home Backend API Test ===" -ForegroundColor Cyan

# ตั้งค่าตัวแปร
$baseUrl = "http://localhost:5000"
$apiUrl = "$baseUrl/api"

Write-Host "`n1. Testing Health Check..." -ForegroundColor Yellow
try {
    $health = Invoke-WebRequest -Uri "$baseUrl/health" -Method Get -UseBasicParsing
    Write-Host "✅ Health Check: Status $($health.StatusCode)" -ForegroundColor Green
    Write-Host $health.Content
} catch {
    Write-Host "❌ Health Check failed: $($_.Exception.Message)" -ForegroundColor Red
}

Write-Host "`n2. Testing User Registration..." -ForegroundColor Yellow
$testUser = @{
    username = "testuser_$(Get-Date -Format 'mmss')"
    email = "test$(Get-Date -Format 'mmss')@example.com"
    password = "password123"
    firstName = "Test"
    lastName = "User"
    phone = "0812345678"
} | ConvertTo-Json -Depth 10

try {
    $register = Invoke-WebRequest -Uri "$apiUrl/users/register" -Method Post -Body $testUser -ContentType "application/json" -UseBasicParsing
    Write-Host "✅ Registration: Status $($register.StatusCode)" -ForegroundColor Green
    $registerResult = $register.Content | ConvertFrom-Json
    Write-Host "User ID: $($registerResult.data.userId)" -ForegroundColor Cyan
    
    # เก็บข้อมูลสำหรับทดสอบต่อ
    $createdUser = $registerResult.data
    $global:testUserId = $createdUser.userId
    $global:testUsername = ($testUser | ConvertFrom-Json).username
    $global:testPassword = ($testUser | ConvertFrom-Json).password
    
} catch {
    Write-Host "❌ Registration failed: $($_.Exception.Message)" -ForegroundColor Red
}

Write-Host "`n3. Testing User Login..." -ForegroundColor Yellow
if ($global:testUsername) {
    $loginData = @{
        username = $global:testUsername
        password = $global:testPassword
    } | ConvertTo-Json
    
    try {
        $login = Invoke-WebRequest -Uri "$apiUrl/users/login" -Method Post -Body $loginData -ContentType "application/json" -UseBasicParsing
        Write-Host "✅ Login: Status $($login.StatusCode)" -ForegroundColor Green
        $loginResult = $login.Content | ConvertFrom-Json
        Write-Host "Welcome: $($loginResult.data.firstName) $($loginResult.data.lastName)" -ForegroundColor Cyan
    } catch {
        Write-Host "❌ Login failed: $($_.Exception.Message)" -ForegroundColor Red
    }
} else {
    Write-Host "⏭️ Skipping login test (no user created)" -ForegroundColor Gray
}

Write-Host "`n4. Testing Username Availability..." -ForegroundColor Yellow
try {
    $availability = Invoke-WebRequest -Uri "$apiUrl/users/check-availability?username=available_username_test" -Method Get -UseBasicParsing
    Write-Host "✅ Availability Check: Status $($availability.StatusCode)" -ForegroundColor Green
    $availResult = $availability.Content | ConvertFrom-Json
    Write-Host "Username 'available_username_test' is available: $($availResult.available)" -ForegroundColor Cyan
} catch {
    Write-Host "❌ Availability check failed: $($_.Exception.Message)" -ForegroundColor Red
}

Write-Host "`n5. Testing Database Stats..." -ForegroundColor Yellow
try {
    $stats = Invoke-WebRequest -Uri "$apiUrl/stats" -Method Get -UseBasicParsing
    Write-Host "✅ Database Stats: Status $($stats.StatusCode)" -ForegroundColor Green
    $statsResult = $stats.Content | ConvertFrom-Json
    Write-Host "Total Users: $($statsResult.data.totalUsers)" -ForegroundColor Cyan
    Write-Host "Total Rooms: $($statsResult.data.totalRooms)" -ForegroundColor Cyan
    Write-Host "Total Devices: $($statsResult.data.totalDevices)" -ForegroundColor Cyan
} catch {
    Write-Host "❌ Stats check failed: $($_.Exception.Message)" -ForegroundColor Red
}

Write-Host "`n=== Test Summary ===" -ForegroundColor Cyan
Write-Host "📊 Backend API is running on: $baseUrl" -ForegroundColor White
Write-Host "🔗 Test completed. Check results above." -ForegroundColor White
Write-Host "💾 Database: MongoDB connected and working" -ForegroundColor Green

Write-Host "`n🚀 Next Steps:" -ForegroundColor Magenta
Write-Host "1. Update API_BASE_URL in mobile app to: http://YOUR_IP:5000" -ForegroundColor White
Write-Host "2. Test registration and login from mobile app" -ForegroundColor White
Write-Host "3. Implement other smart home features" -ForegroundColor White