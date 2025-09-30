# Smart Home Backend - User Registration Test Script
# ทดสอบการสมัครสมาชิกและระบบ validation

Write-Host "=== Smart Home Backend - User Registration Test ===" -ForegroundColor Cyan
Write-Host ""

try {
    # 1. Test Server Health
    Write-Host "1. Testing Server Health..." -ForegroundColor Yellow
    $health = Invoke-RestMethod -Uri "http://localhost:5000/health" -Method Get
    Write-Host "   ✓ Server Status: $($health.status)" -ForegroundColor Green
    Write-Host ""

    # 2. Test Username Availability (Existing)
    Write-Host "2. Testing Username Availability (Existing User)..." -ForegroundColor Yellow
    $check1 = Invoke-RestMethod -Uri "http://localhost:5000/api/users/check-availability?username=OLE" -Method Get
    Write-Host "   Username 'OLE' - Available: $($check1.available)" -ForegroundColor $(if($check1.available){"Green"}else{"Red"})
    Write-Host "   Message: $($check1.message)" -ForegroundColor $(if($check1.available){"Green"}else{"Red"})
    Write-Host ""

    # 3. Test Email Availability (Existing)
    Write-Host "3. Testing Email Availability (Existing Email)..." -ForegroundColor Yellow
    $check2 = Invoke-RestMethod -Uri "http://localhost:5000/api/users/check-availability?email=OLE@gmail.com" -Method Get
    Write-Host "   Email 'OLE@gmail.com' - Available: $($check2.available)" -ForegroundColor $(if($check2.available){"Green"}else{"Red"})
    Write-Host "   Message: $($check2.message)" -ForegroundColor $(if($check2.available){"Green"}else{"Red"})
    Write-Host ""

    # 4. Test New Username Availability
    Write-Host "4. Testing New Username Availability..." -ForegroundColor Yellow
    $check3 = Invoke-RestMethod -Uri "http://localhost:5000/api/users/check-availability?username=NewTestUser123" -Method Get
    Write-Host "   Username 'NewTestUser123' - Available: $($check3.available)" -ForegroundColor $(if($check3.available){"Green"}else{"Red"})
    Write-Host "   Message: $($check3.message)" -ForegroundColor $(if($check3.available){"Green"}else{"Red"})
    Write-Host ""

    # 5. Test Registration with Existing Data (Should Fail)
    Write-Host "5. Testing Registration with Existing Data (Should Fail)..." -ForegroundColor Yellow
    try {
        $existingData = @{
            username = "OLE"
            email = "OLE@gmail.com"
            password = "ole123456"
            firstName = "Ole"
            lastName = "User"
            phone = "0258668512"
        } | ConvertTo-Json

        $response = Invoke-RestMethod -Uri "http://localhost:5000/api/users/register" -Method Post -Body $existingData -ContentType "application/json" -ErrorAction Stop
        Write-Host "   ❌ Unexpected Success (Should have failed)" -ForegroundColor Red
    } catch {
        if ($_.ErrorDetails) {
            $errorData = $_.ErrorDetails.Message | ConvertFrom-Json
            Write-Host "   ✓ Expected Error: $($errorData.error)" -ForegroundColor Green
            Write-Host "   Code: $($errorData.code)" -ForegroundColor Green
        }
    }
    Write-Host ""

    # 6. Test Registration with Invalid Data (Should Fail)
    Write-Host "6. Testing Registration with Invalid Data..." -ForegroundColor Yellow
    try {
        $invalidData = @{
            username = "AB"  # Too short
            email = "invalid-email"  # Invalid format
            password = "123"  # Too short
            phone = "123"  # Invalid phone
        } | ConvertTo-Json

        $response = Invoke-RestMethod -Uri "http://localhost:5000/api/users/register" -Method Post -Body $invalidData -ContentType "application/json" -ErrorAction Stop
        Write-Host "   ❌ Unexpected Success (Should have failed)" -ForegroundColor Red
    } catch {
        if ($_.ErrorDetails) {
            $errorData = $_.ErrorDetails.Message | ConvertFrom-Json
            Write-Host "   ✓ Validation Errors Caught:" -ForegroundColor Green
            $errorData.details | ForEach-Object { Write-Host "     - $_" -ForegroundColor Yellow }
        }
    }
    Write-Host ""

    # 7. Test Successful Registration
    Write-Host "7. Testing Successful Registration..." -ForegroundColor Yellow
    $timestamp = Get-Date -Format "MMddHHmmss"
    $validData = @{
        username = "TestUser$timestamp"
        email = "testuser$timestamp@gmail.com"
        password = "password123"
        firstName = "Test"
        lastName = "User"
        phone = "0812345678"
    } | ConvertTo-Json

    $response = Invoke-RestMethod -Uri "http://localhost:5000/api/users/register" -Method Post -Body $validData -ContentType "application/json"
    Write-Host "   ✓ Registration Success!" -ForegroundColor Green
    Write-Host "   Message: $($response.message)" -ForegroundColor Green
    Write-Host "   User ID: $($response.user._id)" -ForegroundColor Green
    Write-Host "   Username: $($response.user.username)" -ForegroundColor Green
    Write-Host "   Email: $($response.user.email)" -ForegroundColor Green
    Write-Host ""

    # 8. Check Database Stats
    Write-Host "8. Checking Database Stats..." -ForegroundColor Yellow
    $systemHealth = Invoke-RestMethod -Uri "http://localhost:5000/api/system/health" -Method Get
    Write-Host "   Total Users in Database: $($systemHealth.database.collections.users)" -ForegroundColor Green
    Write-Host ""

    Write-Host "=== All Tests Completed Successfully! ===" -ForegroundColor Green

} catch {
    Write-Host "❌ Error: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "Make sure the server is running on http://localhost:5000" -ForegroundColor Yellow
}