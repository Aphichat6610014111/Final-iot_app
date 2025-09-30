# Door Control Feature - Setup Guide

## Overview
This feature allows you to control a front door servo motor through the Smart Home app using an ESP32 microcontroller. The system supports remote door open/close commands sent from the mobile app to the backend server, which are then picked up by the ESP32 and executed via servo motor control.

## Components

### 1. Hardware Setup
- **ESP32 WROOM DevKit** - Main microcontroller
- **Micro Servo Motor** (e.g., SG90) - Door actuator
- **5V Power Supply** - External power for servo (1-2A recommended)
- **Capacitor** - 470µF electrolytic (for power stability)
- **Jumper Wires** - For connections

### 2. Wiring Diagram
```
ESP32 WROOM DevKit Connections:
├── GPIO2  → Servo Signal Wire (Orange/Yellow)
├── GND    → Common Ground (Black)
└── 3.3V   → Not used for servo power

External 5V PSU:
├── +5V    → Servo VCC (Red)
├── GND    → Servo GND (Black) + ESP32 GND (Common Ground)
└── Capacitor 470µF (+ to 5V, - to GND, near servo)
```

### 3. Software Components

#### ESP32 Firmware (`main.py`)
- **Location**: `d:/smart-home-backend/main.py`
- **Language**: MicroPython
- **Key Features**:
  - WiFi connectivity and backend polling
  - PWM servo control on GPIO2
  - Smooth servo movement (step-by-step)
  - Command processing for 'FrontDoor' room
  - Duplicate command filtering

#### Mobile App UI (`DoorControlCard.js`)
- **Location**: `d:/smart_homeApp/components/DoorControlCard.js`
- **Features**:
  - Responsive design (mobile/tablet)
  - Real-time status display
  - Confirmation dialogs for safety
  - Loading states and animations
  - Error handling

#### Backend API Integration
- **Server**: `d:/smart-home-backend/server.js`
- **Endpoints Used**:
  - `POST /api/commands` - Send door commands
  - `GET /api/commands/:device_id` - ESP32 polling endpoint

## Installation Steps

### Step 1: Hardware Assembly
1. Connect servo signal wire (orange) to ESP32 GPIO2
2. Connect servo power (red) to external 5V PSU
3. Connect all grounds together: ESP32 GND + Servo GND + PSU GND
4. Add 470µF capacitor across 5V and GND near servo
5. Double-check connections before powering on

### Step 2: ESP32 Firmware Upload
```bash
# Install mpremote (if not already installed)
pip install mpremote

# Upload main.py to ESP32
mpremote connect COM3 fs put d:/smart-home-backend/main.py :/main.py

# Connect to REPL to see boot messages
mpremote connect COM3 repl
```

**Note**: Replace `COM3` with your actual ESP32 serial port.

### Step 3: Configure Network Settings
Edit these values in `main.py` to match your setup:
```python
WIFI_SSID = "YourWiFiName"          # Your WiFi network
WIFI_PASSWORD = "YourWiFiPassword"   # Your WiFi password  
SERVER_IP = "192.168.1.XXX"         # Your PC's IP address
API_KEY = "my-secret-key"            # Match backend API key
DEVICE_ID = "esp32-01"               # Unique device identifier
```

### Step 4: Backend Server Setup
```bash
# Navigate to backend directory
cd d:/smart-home-backend

# Install dependencies (if not done)
npm install

# Start server
npm start
```
Server should start on `http://0.0.0.0:5000`

### Step 5: Mobile App Integration
The `DoorControlCard` component is automatically integrated into the Home screen. No additional setup required.

## Testing

### 1. API Test (Backend Verification)
```bash
cd d:/smart_homeApp
node test-door-api.js
```
This test verifies:
- ✅ Command sending works
- ✅ Command storage in database
- ✅ ESP32 can poll commands
- ✅ Batch command support

### 2. ESP32 Serial Monitor Test
1. Connect to ESP32 serial output (115200 baud)
2. Look for these messages during boot:
```
WiFi connected: ('192.168.1.XXX', '255.255.255.0', '192.168.1.1', '8.8.8.8')
Servo PWM initialized on pin 2
```

3. Send test command via API or app
4. Watch for command processing:
```
Polling for commands: http://192.168.1.XXX:5000/api/commands/esp32-01
Received commands: {'FrontDoor': 'open'}
FrontDoor: moving to OPEN
```

### 3. Mobile App Test
1. Open Smart Home app
2. Navigate to Home screen
3. Locate "Door Control" section
4. Tap "เปิดประตู" (Open Door) button
5. Confirm in dialog
6. Watch for status updates

## Configuration Options

### Servo Timing Adjustment
If servo doesn't move to correct positions, adjust these values in `main.py`:
```python
SERVO_OPEN_US = 2400    # Microseconds for open position
SERVO_CLOSE_US = 600    # Microseconds for closed position
SERVO_STEP_US = 40      # Movement smoothness (lower = smoother)
```

### Pin Configuration
To use different GPIO pin for servo:
```python
SERVO_PIN = 2  # Change to available PWM-capable pin
```
Available PWM pins on ESP32: 2, 4, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23, 25, 26, 27, 32, 33

### Network Timeouts
Adjust polling and HTTP timeouts:
```python
COMMAND_POLL_INTERVAL = 1    # Seconds between command polls
HTTP_TIMEOUT = 60            # HTTP request timeout
SEND_RETRY = 5              # HTTP retry attempts
```

## Troubleshooting

### Common Issues

#### 1. Servo Not Moving
**Symptoms**: Commands send successfully but no servo movement

**Solutions**:
- Check 5V power supply connection and capacity (1-2A)
- Verify common ground between ESP32 and servo PSU
- Check servo signal wire connection to GPIO2
- Monitor ESP32 serial output for PWM initialization errors
- Test with multimeter: GPIO2 should show ~3.3V PWM signal

#### 2. ESP32 Won't Connect to WiFi  
**Symptoms**: Boot messages show WiFi connection failures

**Solutions**:
- Verify SSID and password in `main.py`
- Check WiFi signal strength near ESP32
- Ensure WiFi is 2.4GHz (ESP32 doesn't support 5GHz)
- Try hotspot from phone for testing

#### 3. Commands Not Reaching ESP32
**Symptoms**: App sends commands but ESP32 doesn't respond

**Solutions**:
- Verify SERVER_IP matches your PC's actual IP address
- Check Windows Firewall allows port 5000
- Ensure ESP32 and PC are on same WiFi network
- Test with: `curl -X GET http://YOUR_PC_IP:5000/health`

#### 4. App Connection Errors
**Symptoms**: "Failed to send door command" alerts

**Solutions**:
- Check backend server is running (`npm start`)
- Verify API_KEY matches between app and server
- Test API manually with `node test-door-api.js`
- Check mobile device WiFi connection

### Advanced Troubleshooting

#### ESP32 Debug Commands
Access REPL and test servo manually:
```python
from machine import Pin, PWM
servo = PWM(Pin(2), freq=50)
servo.duty_u16(int(600 * 65535 // 20000))   # Close
servo.duty_u16(int(2400 * 65535 // 20000))  # Open
```

#### Network Debugging
Test ESP32 HTTP connectivity:
```python
import urequests
response = urequests.get('http://192.168.1.XXX:5000/health')
print(response.text)
```

## Safety Considerations

### For Model/Prototype Use
- Use micro servo (SG90 or similar) for light loads only
- Add current limiting if needed
- Monitor servo temperature during extended use

### For Real Door Installation
⚠️ **WARNING**: Real door installation requires professional setup

**Required additions for real doors**:
- Linear actuator or heavy-duty motor system
- Limit switches for open/close positions
- Emergency stop button (physical)
- Manual override mechanism
- Current protection and fusing
- Safety sensors (IR/ultrasonic obstacle detection)
- UPS/battery backup for power failures
- Professional electrical installation

## API Reference

### Send Door Command
```javascript
// Single room command
POST /api/commands
{
  "device_id": "esp32-01",
  "room": "FrontDoor", 
  "command": "open"  // or "close"
}

// Batch commands
POST /api/commands  
{
  "device_id": "esp32-01",
  "commands": {
    "FrontDoor": "open",
    "Living Room": "on"
  }
}
```

### Check Command Status
```javascript
GET /api/commands/esp32-01

Response:
{
  "device_id": "esp32-01",
  "commands": {
    "FrontDoor": "open",
    "Living Room": "on"
  },
  "ts": "2025-09-27T10:30:00Z"
}
```

## File Structure
```
smart-home-backend/
├── main.py              # ESP32 MicroPython firmware
├── server.js            # Backend API server
└── test-server.js       # Server tests

smart_homeApp/
├── components/
│   └── DoorControlCard.js    # Door control UI component  
├── screens/
│   └── ImprovedHomeScreen.js # Home screen with door control
├── services/
│   └── api.js               # API service functions
└── test-door-api.js         # Door API test script
```

## Conclusion

This door control feature provides a complete IoT solution for remote door operation. The system is designed with safety, reliability, and user experience in mind. For production use, especially with real doors, please consult with qualified professionals for proper safety implementations.

For support or questions, refer to the troubleshooting section or examine the serial output from your ESP32 for diagnostic information.