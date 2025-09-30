const axios = require('axios');

// ESP32 Debug Script - ตรวจสอบสถานะการทำงาน
const SERVER_URL = 'http://192.168.1.198:5000';
const API_KEY = 'my-secret-key';
const DEVICE_ID = 'esp32-01';

async function debugESP32() {
    console.log('🔍 ESP32 Debug Script - ตรวจสอบสถานะการทำงาน');
    console.log('=' .repeat(60));
    
    try {
        // 1. ตรวจสอบ Backend Status
        console.log('1. 📡 ตรวจสอบ Backend Status...');
        const statsResponse = await axios.get(`${SERVER_URL}/api/stats`);
        console.log('   ✅ Backend Status: Online');
        console.log(`   📊 Stats: ${JSON.stringify(statsResponse.data.data, null, 2)}`);
        
        // 2. ตรวจสอบ Current Commands
        console.log('\n2. 📋 ตรวจสอบ Command Queue...');
        const commandsResponse = await axios.get(`${SERVER_URL}/api/commands/${DEVICE_ID}`, {
            headers: { 'x-api-key': API_KEY }
        });
        console.log(`   📤 Commands สำหรับ ${DEVICE_ID}:`);
        console.log(`   ${JSON.stringify(commandsResponse.data, null, 2)}`);
        
        // 3. ส่งคำสั่ง Test Stop
        console.log('\n3. 🛑 ส่งคำสั่ง Emergency Stop...');
        const stopResponse = await axios.post(`${SERVER_URL}/api/commands`, {
            device_id: DEVICE_ID,
            room: 'FrontDoor',
            command: 'stop'
        }, {
            headers: { 
                'x-api-key': API_KEY,
                'Content-Type': 'application/json'
            }
        });
        console.log('   ✅ Stop Command Sent:', stopResponse.data);
        
        // 4. รอ 2 วินาที
        console.log('\n4. ⏱️  รอ 2 วินาที...');
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        // 5. ส่งคำสั่ง Open
        console.log('\n5. 🚪 ส่งคำสั่ง Open...');
        const openResponse = await axios.post(`${SERVER_URL}/api/commands`, {
            device_id: DEVICE_ID,
            room: 'FrontDoor', 
            command: 'open'
        }, {
            headers: { 
                'x-api-key': API_KEY,
                'Content-Type': 'application/json'
            }
        });
        console.log('   ✅ Open Command Sent:', openResponse.data);
        
        // 6. ตรวจสอบ Commands หลังส่ง
        console.log('\n6. 📋 ตรวจสอบ Command Queue หลังส่งคำสั่ง...');
        const finalCommandsResponse = await axios.get(`${SERVER_URL}/api/commands/${DEVICE_ID}`, {
            headers: { 'x-api-key': API_KEY }
        });
        console.log(`   📤 Updated Commands:`);
        console.log(`   ${JSON.stringify(finalCommandsResponse.data, null, 2)}`);
        
        // 7. ตรวจสอบ Sensor Data ล่าสุด
        console.log('\n7. 🌡️  ตรวจสอบ Sensor Data ล่าสุด...');
        try {
            const sensorResponse = await axios.get(`${SERVER_URL}/api/sensor/latest`);
            console.log('   📊 Latest Sensor Data:');
            console.log(`   Device: ${sensorResponse.data.device_id || 'N/A'}`);
            console.log(`   Timestamp: ${sensorResponse.data.ts || 'N/A'}`);
            console.log(`   Sensors: ${JSON.stringify(sensorResponse.data.sensors, null, 2)}`);
        } catch (sensorErr) {
            console.log('   ❌ No sensor data available');
        }
        
        console.log('\n' + '='.repeat(60));
        console.log('🔍 **การวินิจฉัย:**');
        console.log('   ✅ Backend Server: ทำงานปกติ');
        console.log('   ✅ Command API: ส่งคำสั่งได้');
        console.log('   ✅ Mobile App: เชื่อมต่อได้แล้ว (จาก logs)');
        console.log('');
        console.log('❓ **ขั้นตอนต่อไป:**');
        console.log('   1. ตรวจสอบ ESP32 Serial Monitor (115200 baud)');
        console.log('   2. ดูว่ามี messages แบบนี้หรือไม่:');
        console.log('      - "Polling for commands: http://192.168.1.198:5000/api/commands/esp32-01"');
        console.log('      - "Received commands: {\'FrontDoor\': \'open\'}"');
        console.log('      - "FrontDoor: starting 360° OPEN rotation"');
        console.log('   3. หากไม่มี messages ดังกล่าว:');
        console.log('      - ตรวจสอบ WiFi connection ของ ESP32');
        console.log('      - ตรวจสอบ SERVER_IP ใน main.py = "192.168.1.198"');
        console.log('      - ตรวจสอบ API_KEY ใน main.py = "my-secret-key"');
        console.log('   4. หากมี messages แต่ servo ไม่ทำงาน:');
        console.log('      - ตรวจสอบ GPIO2 connection');
        console.log('      - ตรวจสอบ 5V power supply');
        console.log('      - ตรวจสอบ common ground');
        
    } catch (error) {
        console.log('❌ Error:', error.message);
        if (error.response) {
            console.log('   Status:', error.response.status);
            console.log('   Data:', error.response.data);
        }
    }
}

// รัน debug script
debugESP32().catch(console.error);