// -----------------------------
// server.js
// -----------------------------
const express = require("express");
const mongoose = require("mongoose");
const bodyParser = require("body-parser");
const cors = require("cors");

const app = express();

// -----------------------------
// Middleware
// -----------------------------
app.use(cors());
app.use(bodyParser.json({ limit: "50kb" }));
app.use(bodyParser.urlencoded({ extended: true }));

// Simple API key enforcement for ingestion endpoints (basic protection)
const REQUIRED_API_KEY = process.env.API_KEY || 'my-secret-key';

function requireApiKey(req, res, next) {
    const key = req.headers['x-api-key'] || req.get('x-api-key');
    if (!key) {
        console.warn('Missing x-api-key from', req.ip || req.connection.remoteAddress);
        return res.status(401).json({ error: 'Missing x-api-key' });
    }
    if (key !== REQUIRED_API_KEY) {
        console.warn('Invalid x-api-key from', req.ip || req.connection.remoteAddress);
        return res.status(401).json({ error: 'Unauthorized' });
    }
    next();
}

// -----------------------------
// MongoDB Connection (configurable for tests via MONGO_URI)
// -----------------------------
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/smart_home';
mongoose.connect(MONGO_URI);

const db = mongoose.connection;
db.on("error", console.error.bind(console, "MongoDB connection error:"));
db.once("open", () => console.log("MongoDB connected!"));

// -----------------------------
// Schema
// -----------------------------

// User Schema
const userSchema = new mongoose.Schema({
    username: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    firstName: String,
    lastName: String,
    phone: String,
    avatar: String,
    role: { type: String, default: 'user', enum: ['admin', 'user'] },
    isActive: { type: Boolean, default: true },
    lastLogin: Date,
    preferences: {
        theme: { type: String, default: 'light' },
        notifications: { type: Boolean, default: true },
        language: { type: String, default: 'th' }
    }
}, { timestamps: true });

const User = mongoose.model('User', userSchema);

// Room Schema
const roomSchema = new mongoose.Schema({
    name: { type: String, required: true },
    description: String,
    icon: String,
    color: String,
    devices: [{ type: String }],
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    isActive: { type: Boolean, default: true }
}, { timestamps: true });

const Room = mongoose.model('Room', roomSchema);

// Device Schema
const deviceSchema = new mongoose.Schema({
    deviceId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    type: { type: String, required: true, enum: ['light', 'door', 'sensor', 'camera', 'air_conditioner', 'fan'] },
    room: { type: String, required: true },
    roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room' },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, default: 'offline', enum: ['online', 'offline', 'error'] },
    lastSeen: Date,
    properties: {
        state: String, // on/off
        brightness: Number,
        temperature: Number,
        humidity: Number
    },
    isActive: { type: Boolean, default: true }
}, { timestamps: true });

const Device = mongoose.model('Device', deviceSchema);

// Notification Schema
const notificationSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    type: { type: String, required: true, enum: ['info', 'warning', 'error', 'success'] },
    deviceId: String,
    room: String,
    isRead: { type: Boolean, default: false },
    priority: { type: String, default: 'normal', enum: ['low', 'normal', 'high', 'urgent'] }
}, { timestamps: true });

const Notification = mongoose.model('Notification', notificationSchema);

// Scene Schema
const sceneSchema = new mongoose.Schema({
    name: { type: String, required: true },
    description: String,
    icon: String,
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    devices: [{
        deviceId: String,
        room: String,
        state: String,
        properties: Object
    }],
    isActive: { type: Boolean, default: true }
}, { timestamps: true });

const Scene = mongoose.model('Scene', sceneSchema);

const sensorSchema = new mongoose.Schema({
    timestamp: { type: Date, default: Date.now },
    room: String,
    temp: Number,
    hum: Number,
    light_status: String,
    door_status: String,
    tcrt_value: Number,
    ultrasonic_cm: Number
});

const SensorData = mongoose.model("SensorData", sensorSchema);

// -----------------------------
// Command schema (persist latest commands per device)
// -----------------------------
const commandSchema = new mongoose.Schema({
    device_id: { type: String, required: true, index: true },
    room: { type: String, required: true, index: true },
    commands: { type: Object, default: {} },
    timestamp: { type: Date, default: Date.now }
});

// One document per device_id + room. This allows storing commands per-room.
const Command = mongoose.model("Command", commandSchema);

// -----------------------------
// Schedule schema
// Simple schedule format: one document per scheduled action
// Fields:
// - device_id: string
// - room: string
// - state: string ('on'|'off')
// - time: string 'HH:MM' (24h) in server local time
// - days: [0..6] optional array of weekdays (0=Sunday) - if empty or omitted, applies every day
// - enabled: boolean
// - createdAt / updatedAt
const scheduleSchema = new mongoose.Schema({
    device_id: { type: String, required: true, index: true },
    room: { type: String, required: true },
    state: { type: String, required: true },
    time: { type: String, required: true },
    days: { type: [Number], default: [] },
    enabled: { type: Boolean, default: true }
}, { timestamps: true });

const Schedule = mongoose.model('Schedule', scheduleSchema);

// -----------------------------
// Scheduler agent: pre-create Command docs a few minutes before schedule time
// This helps offline devices receive scheduled actions when they next poll.
const PRECREATE_MINUTES = parseInt(process.env.PRECREATE_MINUTES || '2', 10); // how many minutes ahead to materialize

async function precreateCommandsFromSchedules() {
    try {
        const now = new Date();
        const ahead = new Date(now.getTime() + PRECREATE_MINUTES * 60 * 1000);
        const hh = String(ahead.getHours()).padStart(2, '0');
        const mm = String(ahead.getMinutes()).padStart(2, '0');
        const targetTime = `${hh}:${mm}`;
        const weekday = ahead.getDay();

        // Find schedules that match targetTime and are enabled
        const schedules = await Schedule.find({ time: targetTime, enabled: true });
        for (const s of schedules) {
            try {
                if (s.days && s.days.length > 0 && !s.days.includes(weekday)) continue;
                // Upsert a Command document for the device+room so device will receive it on next poll
                await Command.findOneAndUpdate({ device_id: s.device_id, room: s.room }, { commands: { state: s.state }, timestamp: new Date() }, { upsert: true });
                console.log(`Pre-created command for ${s.device_id}/${s.room} => ${s.state} at ${targetTime}`);
            } catch (e) {
                console.error('Error precreating command from schedule:', e && e.message ? e.message : e);
            }
        }
    } catch (e) {
        console.error('precreateCommandsFromSchedules failed:', e && e.message ? e.message : e);
    }
}

// Start scheduler every 60s
setInterval(precreateCommandsFromSchedules, 60 * 1000);
// Run once at startup
precreateCommandsFromSchedules().catch(()=>{});

// -----------------------------
// Auto Notification System
// -----------------------------
async function checkSensorAnomalies() {
    try {
        const now = new Date();
        const fiveMinutesAgo = new Date(now.getTime() - 5 * 60 * 1000);
        
        // ตรวจสอบข้อมูลล่าสุดจากแต่ละห้อง
        const rooms = await SensorData.aggregate([
            { $match: { timestamp: { $gte: fiveMinutesAgo } } },
            { $group: { _id: '$room', latestData: { $last: '$$ROOT' } } }
        ]);
        
        for (const roomData of rooms) {
            const data = roomData.latestData;
            const room = roomData._id;
            
            // ตรวจสอบอุณหภูมิสูงผิดปกติ (>35°C)
            if (data.temp && data.temp > 35) {
                await createAutoNotification({
                    room,
                    title: `🌡️ อุณหภูมิสูงผิดปกติ`,
                    message: `อุณหภูมิใน${room} สูงถึง ${data.temp}°C กรุณาตรวจสอบ`,
                    type: 'warning',
                    priority: 'high'
                });
            }
            
            // ตรวจสอบความชื้นสูงผิดปกติ (>80%)
            if (data.hum && data.hum > 80) {
                await createAutoNotification({
                    room,
                    title: `💧 ความชื้นสูงผิดปกติ`,
                    message: `ความชื้นใน${room} สูงถึง ${data.hum}% อาจเกิดเชื้อรา`,
                    type: 'warning',
                    priority: 'normal'
                });
            }
            
            // ตรวจสอบประตูเปิดค้างนาน (สำหรับ Door/Object)
            if (room === 'Door/Object' && data.door_status === 'Open') {
                const thirtyMinutesAgo = new Date(now.getTime() - 30 * 60 * 1000);
                if (data.timestamp <= thirtyMinutesAgo) {
                    await createAutoNotification({
                        room,
                        title: `🚪 ประตูเปิดค้างนาน`,
                        message: `ประตูหน้าบ้านเปิดค้างมาแล้ว 30 นาที กรุณาตรวจสอบ`,
                        type: 'warning',
                        priority: 'high'
                    });
                }
            }
        }
        
        // ตรวจสอบอุปกรณ์ออฟไลน์
        const offlineDevices = await Device.find({
            status: 'online',
            lastSeen: { $lt: new Date(now.getTime() - 10 * 60 * 1000) } // 10 นาที
        });
        
        for (const device of offlineDevices) {
            await Device.findByIdAndUpdate(device._id, { status: 'offline' });
            
            await createAutoNotification({
                deviceId: device.deviceId,
                room: device.room,
                title: `📱 อุปกรณ์ออฟไลน์`,
                message: `${device.name} ใน${device.room} ออฟไลน์`,
                type: 'error',
                priority: 'normal'
            });
        }
        
    } catch (err) {
        console.error('Sensor anomaly check error:', err);
    }
}

async function createAutoNotification({ room, deviceId, title, message, type, priority }) {
    try {
        // หาผู้ใช้ที่มีห้องหรืออุปกรณ์นี้
        let users = [];
        
        if (deviceId) {
            const device = await Device.findOne({ deviceId, isActive: true });
            if (device) users.push(device.userId);
        } else if (room) {
            const roomDoc = await Room.findOne({ name: room, isActive: true });
            if (roomDoc) users.push(roomDoc.userId);
        }
        
        // ถ้าไม่พบผู้ใช้ เอาทุกคน (สำหรับข้อมูลทั่วไป)
        if (users.length === 0) {
            const allUsers = await User.find({ isActive: true });
            users = allUsers.map(u => u._id);
        }
        
        // ตรวจสอบว่าแจ้งเตือนซ้ำใน 1 ชั่วโมงไหม
        const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
        
        for (const userId of users) {
            const existingNotification = await Notification.findOne({
                userId,
                title,
                room,
                deviceId,
                createdAt: { $gte: oneHourAgo }
            });
            
            if (!existingNotification) {
                const notification = new Notification({
                    userId,
                    title,
                    message,
                    type,
                    room,
                    deviceId,
                    priority
                });
                await notification.save();
            }
        }
    } catch (err) {
        console.error('Create auto notification error:', err);
    }
}

// เริ่มระบบตรวจสอบอัตโนมัติทุก 5 นาที
setInterval(checkSensorAnomalies, 5 * 60 * 1000);
// Run once at startup
setTimeout(checkSensorAnomalies, 10000); // รอ 10 วินาทีหลัง start

// -----------------------------
// API Endpoints
// -----------------------------

// -----------------------------
// User Management APIs
// -----------------------------

// POST /api/users/register - สมัครสมาชิก
app.post('/api/users/register', async (req, res) => {
    try {
        const { username, email, password, firstName, lastName, phone } = req.body;
        
        // Validate required fields
        const errors = [];
        if (!username || username.trim().length === 0) {
            errors.push('ชื่อผู้ใช้ห้ามว่าง');
        }
        if (!email || email.trim().length === 0) {
            errors.push('อีเมลห้ามว่าง');
        }
        if (!password || password.length === 0) {
            errors.push('รหัสผ่านห้ามว่าง');
        }
        
        // Validate email format
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (email && !emailRegex.test(email)) {
            errors.push('รูปแบบอีเมลไม่ถูกต้อง');
        }
        
        // Validate password length
        if (password && password.length < 6) {
            errors.push('รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร');
        }
        
        // Validate username format
        if (username && (username.length < 3 || username.length > 20)) {
            errors.push('ชื่อผู้ใช้ต้องมีความยาว 3-20 ตัวอักษร');
        }
        
        // Validate phone number format (optional)
        if (phone && phone.length > 0) {
            const phoneRegex = /^[0-9]{10}$/;
            if (!phoneRegex.test(phone.replace(/[^0-9]/g, ''))) {
                errors.push('เบอร์โทรศัพท์ต้องเป็นตัวเลข 10 หลัก');
            }
        }
        
        if (errors.length > 0) {
            return res.status(400).json({ 
                error: 'ข้อมูลไม่ถูกต้อง', 
                details: errors,
                code: 'VALIDATION_ERROR'
            });
        }
        
        // ตรวจสอบว่ามี username หรือ email ซ้ำไหม
        const existingUser = await User.findOne({ $or: [{ username }, { email }] });
        if (existingUser) {
            let errorMessage = '';
            if (existingUser.username === username && existingUser.email === email) {
                errorMessage = 'ชื่อผู้ใช้และอีเมลนี้ถูกใช้งานแล้ว';
            } else if (existingUser.username === username) {
                errorMessage = 'ชื่อผู้ใช้นี้ถูกใช้งานแล้ว กรุณาเลือกชื่อผู้ใช้อื่น';
            } else {
                errorMessage = 'อีเมลนี้ถูกใช้งานแล้ว กรุณาใช้อีเมลอื่น';
            }
            return res.status(409).json({ 
                error: errorMessage,
                code: 'DUPLICATE_DATA',
                details: {
                    duplicateUsername: existingUser.username === username,
                    duplicateEmail: existingUser.email === email
                }
            });
        }
        
        // Clean and prepare user data
        const userData = {
            username: username.trim(),
            email: email.trim().toLowerCase(),
            password: password,
            firstName: firstName ? firstName.trim() : '',
            lastName: lastName ? lastName.trim() : '',
            phone: phone ? phone.replace(/[^0-9]/g, '') : ''
        };
        
        console.log('Creating user with data:', { 
            username: userData.username, 
            email: userData.email,
            hasPassword: !!userData.password 
        });
        
        const user = new User(userData);
        await user.save();
        
        console.log('User created successfully:', user._id);
        
        // ไม่ส่ง password กลับ
        const userResponse = user.toObject();
        delete userResponse.password;
        
        res.status(201).json({ 
            success: true, 
            message: 'สมัครสมาชิกสำเร็จ',
            user: userResponse 
        });
    } catch (err) {
        console.error('Register error:', err);
        
        // Handle MongoDB duplicate key error
        if (err.code === 11000) {
            const field = Object.keys(err.keyPattern)[0];
            const fieldNames = {
                username: 'ชื่อผู้ใช้',
                email: 'อีเมล'
            };
            return res.status(409).json({ 
                error: `${fieldNames[field] || field}นี้ถูกใช้งานแล้ว`,
                code: 'DUPLICATE_KEY',
                field: field
            });
        }
        
        // Handle validation errors
        if (err.name === 'ValidationError') {
            const validationErrors = Object.values(err.errors).map(e => e.message);
            return res.status(400).json({ 
                error: 'ข้อมูลไม่ถูกต้อง',
                details: validationErrors,
                code: 'VALIDATION_ERROR'
            });
        }
        
        // Generic server error
        res.status(500).json({ 
            error: 'เกิดข้อผิดพลาดในระบบ กรุณาลองใหม่อีกครั้ง',
            code: 'INTERNAL_ERROR'
        });
    }
});

// GET /api/users/check-availability - ตรวจสอบว่า username หรือ email มีอยู่แล้วหรือไม่
app.get('/api/users/check-availability', async (req, res) => {
    try {
        const { username, email } = req.query;
        
        if (!username && !email) {
            return res.status(400).json({ error: 'กรุณาระบุ username หรือ email' });
        }
        
        const result = {
            available: true,
            message: 'สามารถใช้งานได้'
        };
        
        if (username) {
            const existingUser = await User.findOne({ username: username.trim() });
            if (existingUser) {
                result.available = false;
                result.message = 'ชื่อผู้ใช้นี้ถูกใช้งานแล้ว';
                result.field = 'username';
            }
        }
        
        if (email && result.available) {
            const existingUser = await User.findOne({ email: email.trim().toLowerCase() });
            if (existingUser) {
                result.available = false;
                result.message = 'อีเมลนี้ถูกใช้งานแล้ว';
                result.field = 'email';
            }
        }
        
        res.json(result);
    } catch (err) {
        console.error('Check availability error:', err);
        res.status(500).json({ error: 'เกิดข้อผิดพลาดในการตรวจสอบ' });
    }
});

// POST /api/users/login - เข้าสู่ระบบ
app.post('/api/users/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        
        if (!username || !password) {
            return res.status(400).json({ error: 'Username and password are required' });
        }
        
        const user = await User.findOne({ 
            $or: [{ username }, { email: username }],
            isActive: true 
        });
        
        if (!user || user.password !== password) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        
        // อัปเดต lastLogin
        user.lastLogin = new Date();
        await user.save();
        
        const userResponse = user.toObject();
        delete userResponse.password;
        
        res.json({ success: true, user: userResponse });
    } catch (err) {
        console.error('Login error:', err);
        res.status(500).json({ error: err.message });
    }
});

// GET /api/users/profile/:userId - ดูข้อมูลโปรไฟล์
app.get('/api/users/profile/:userId', async (req, res) => {
    try {
        const user = await User.findById(req.params.userId).select('-password');
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }
        res.json(user);
    } catch (err) {
        console.error('Get profile error:', err);
        res.status(500).json({ error: err.message });
    }
});

// PUT /api/users/profile/:userId - อัปเดตข้อมูลโปรไฟล์
app.put('/api/users/profile/:userId', async (req, res) => {
    try {
        const { firstName, lastName, phone, avatar, preferences } = req.body;
        
        const user = await User.findByIdAndUpdate(
            req.params.userId,
            { firstName, lastName, phone, avatar, preferences },
            { new: true, runValidators: true }
        ).select('-password');
        
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }
        
        res.json({ success: true, user });
    } catch (err) {
        console.error('Update profile error:', err);
        res.status(500).json({ error: err.message });
    }
});

// -----------------------------
// Room Management APIs
// -----------------------------

// GET /api/rooms/:userId - ดูห้องทั้งหมดของผู้ใช้
app.get('/api/rooms/:userId', async (req, res) => {
    try {
        const rooms = await Room.find({ userId: req.params.userId, isActive: true })
            .populate('userId', 'username firstName lastName')
            .sort({ createdAt: -1 });
        
        // เพิ่มข้อมูล sensor ล่าสุดของแต่ละห้อง
        const roomsWithData = await Promise.all(rooms.map(async (room) => {
            const latestSensor = await SensorData.findOne({ room: room.name })
                .sort({ timestamp: -1 });
            
            const deviceCount = await Device.countDocuments({ 
                userId: req.params.userId, 
                room: room.name,
                isActive: true 
            });
            
            return {
                ...room.toObject(),
                latestSensor,
                deviceCount
            };
        }));
        
        res.json(roomsWithData);
    } catch (err) {
        console.error('Get rooms error:', err);
        res.status(500).json({ error: err.message });
    }
});

// POST /api/rooms - สร้างห้องใหม่
app.post('/api/rooms', async (req, res) => {
    try {
        const { name, description, icon, color, userId } = req.body;
        
        if (!name || !userId) {
            return res.status(400).json({ error: 'Name and userId are required' });
        }
        
        // ตรวจสอบว่าห้องนี้มีอยู่แล้วไหม
        const existingRoom = await Room.findOne({ name, userId, isActive: true });
        if (existingRoom) {
            return res.status(409).json({ error: 'Room already exists' });
        }
        
        const room = new Room({ name, description, icon, color, userId });
        await room.save();
        
        res.status(201).json({ success: true, room });
    } catch (err) {
        console.error('Create room error:', err);
        res.status(500).json({ error: err.message });
    }
});

// PUT /api/rooms/:roomId - อัปเดตข้อมูลห้อง
app.put('/api/rooms/:roomId', async (req, res) => {
    try {
        const { name, description, icon, color } = req.body;
        
        const room = await Room.findByIdAndUpdate(
            req.params.roomId,
            { name, description, icon, color },
            { new: true, runValidators: true }
        );
        
        if (!room) {
            return res.status(404).json({ error: 'Room not found' });
        }
        
        res.json({ success: true, room });
    } catch (err) {
        console.error('Update room error:', err);
        res.status(500).json({ error: err.message });
    }
});

// DELETE /api/rooms/:roomId - ลบห้อง (soft delete)
app.delete('/api/rooms/:roomId', async (req, res) => {
    try {
        const room = await Room.findByIdAndUpdate(
            req.params.roomId,
            { isActive: false },
            { new: true }
        );
        
        if (!room) {
            return res.status(404).json({ error: 'Room not found' });
        }
        
        // ปิดการใช้งานอุปกรณ์ในห้องนี้ด้วย
        await Device.updateMany(
            { roomId: req.params.roomId },
            { isActive: false }
        );
        
        res.json({ success: true, message: 'Room deleted successfully' });
    } catch (err) {
        console.error('Delete room error:', err);
        res.status(500).json({ error: err.message });
    }
});

// -----------------------------
// Device Management APIs
// -----------------------------

// GET /api/devices/:userId - ดูอุปกรณ์ทั้งหมดของผู้ใช้
app.get('/api/devices/:userId', async (req, res) => {
    try {
        const { room } = req.query;
        
        let query = { userId: req.params.userId, isActive: true };
        if (room) {
            query.room = room;
        }
        
        const devices = await Device.find(query)
            .populate('roomId', 'name description icon color')
            .sort({ createdAt: -1 });
        
        res.json(devices);
    } catch (err) {
        console.error('Get devices error:', err);
        res.status(500).json({ error: err.message });
    }
});

// POST /api/devices - เพิ่มอุปกรณ์ใหม่
app.post('/api/devices', async (req, res) => {
    try {
        const { deviceId, name, type, room, roomId, userId } = req.body;
        
        if (!deviceId || !name || !type || !room || !userId) {
            return res.status(400).json({ error: 'DeviceId, name, type, room, and userId are required' });
        }
        
        // ตรวจสอบว่า deviceId ซ้ำไหม
        const existingDevice = await Device.findOne({ deviceId });
        if (existingDevice) {
            return res.status(409).json({ error: 'Device ID already exists' });
        }
        
        const device = new Device({ deviceId, name, type, room, roomId, userId });
        await device.save();
        
        // อัปเดตรายการ devices ในห้อง
        if (roomId) {
            await Room.findByIdAndUpdate(
                roomId,
                { $addToSet: { devices: deviceId } }
            );
        }
        
        res.status(201).json({ success: true, device });
    } catch (err) {
        console.error('Create device error:', err);
        res.status(500).json({ error: err.message });
    }
});

// PUT /api/devices/:deviceId - อัปเดตข้อมูลอุปกรณ์
app.put('/api/devices/:deviceId', async (req, res) => {
    try {
        const { name, type, room, roomId, properties, status } = req.body;
        
        const device = await Device.findOneAndUpdate(
            { deviceId: req.params.deviceId },
            { name, type, room, roomId, properties, status, lastSeen: new Date() },
            { new: true, runValidators: true }
        );
        
        if (!device) {
            return res.status(404).json({ error: 'Device not found' });
        }
        
        res.json({ success: true, device });
    } catch (err) {
        console.error('Update device error:', err);
        res.status(500).json({ error: err.message });
    }
});

// DELETE /api/devices/:deviceId - ลบอุปกรณ์ (soft delete)
app.delete('/api/devices/:deviceId', async (req, res) => {
    try {
        const device = await Device.findOneAndUpdate(
            { deviceId: req.params.deviceId },
            { isActive: false },
            { new: true }
        );
        
        if (!device) {
            return res.status(404).json({ error: 'Device not found' });
        }
        
        // ลบ deviceId ออกจากห้อง
        await Room.updateMany(
            { devices: req.params.deviceId },
            { $pull: { devices: req.params.deviceId } }
        );
        
        res.json({ success: true, message: 'Device deleted successfully' });
    } catch (err) {
        console.error('Delete device error:', err);
        res.status(500).json({ error: err.message });
    }
});

// -----------------------------
// Notification APIs
// -----------------------------

// GET /api/notifications/:userId - ดูการแจ้งเตือนทั้งหมด
app.get('/api/notifications/:userId', async (req, res) => {
    try {
        const { limit = 50, page = 1, unreadOnly = false } = req.query;
        
        let query = { userId: req.params.userId };
        if (unreadOnly === 'true') {
            query.isRead = false;
        }
        
        const notifications = await Notification.find(query)
            .sort({ createdAt: -1 })
            .limit(parseInt(limit))
            .skip((parseInt(page) - 1) * parseInt(limit));
        
        const unreadCount = await Notification.countDocuments({
            userId: req.params.userId,
            isRead: false
        });
        
        res.json({ notifications, unreadCount });
    } catch (err) {
        console.error('Get notifications error:', err);
        res.status(500).json({ error: err.message });
    }
});

// POST /api/notifications - สร้างการแจ้งเตือนใหม่
app.post('/api/notifications', async (req, res) => {
    try {
        const { userId, title, message, type, deviceId, room, priority } = req.body;
        
        if (!userId || !title || !message || !type) {
            return res.status(400).json({ error: 'UserId, title, message, and type are required' });
        }
        
        const notification = new Notification({
            userId, title, message, type, deviceId, room, priority
        });
        await notification.save();
        
        res.status(201).json({ success: true, notification });
    } catch (err) {
        console.error('Create notification error:', err);
        res.status(500).json({ error: err.message });
    }
});

// PUT /api/notifications/:notificationId/read - อ่านการแจ้งเตือน
app.put('/api/notifications/:notificationId/read', async (req, res) => {
    try {
        const notification = await Notification.findByIdAndUpdate(
            req.params.notificationId,
            { isRead: true },
            { new: true }
        );
        
        if (!notification) {
            return res.status(404).json({ error: 'Notification not found' });
        }
        
        res.json({ success: true, notification });
    } catch (err) {
        console.error('Mark notification read error:', err);
        res.status(500).json({ error: err.message });
    }
});

// PUT /api/notifications/:userId/read-all - อ่านการแจ้งเตือนทั้งหมด
app.put('/api/notifications/:userId/read-all', async (req, res) => {
    try {
        await Notification.updateMany(
            { userId: req.params.userId, isRead: false },
            { isRead: true }
        );
        
        res.json({ success: true, message: 'All notifications marked as read' });
    } catch (err) {
        console.error('Mark all notifications read error:', err);
        res.status(500).json({ error: err.message });
    }
});

// DELETE /api/notifications/:notificationId - ลบการแจ้งเตือน
app.delete('/api/notifications/:notificationId', async (req, res) => {
    try {
        const notification = await Notification.findByIdAndDelete(req.params.notificationId);
        
        if (!notification) {
            return res.status(404).json({ error: 'Notification not found' });
        }
        
        res.json({ success: true, message: 'Notification deleted successfully' });
    } catch (err) {
        console.error('Delete notification error:', err);
        res.status(500).json({ error: err.message });
    }
});

// -----------------------------
// Scene Management APIs
// -----------------------------

// GET /api/scenes/:userId - ดูซีนทั้งหมด
app.get('/api/scenes/:userId', async (req, res) => {
    try {
        const scenes = await Scene.find({ userId: req.params.userId, isActive: true })
            .sort({ createdAt: -1 });
        
        res.json(scenes);
    } catch (err) {
        console.error('Get scenes error:', err);
        res.status(500).json({ error: err.message });
    }
});

// POST /api/scenes - สร้างซีนใหม่
app.post('/api/scenes', async (req, res) => {
    try {
        const { name, description, icon, userId, devices } = req.body;
        
        if (!name || !userId) {
            return res.status(400).json({ error: 'Name and userId are required' });
        }
        
        const scene = new Scene({ name, description, icon, userId, devices });
        await scene.save();
        
        res.status(201).json({ success: true, scene });
    } catch (err) {
        console.error('Create scene error:', err);
        res.status(500).json({ error: err.message });
    }
});

// POST /api/scenes/:sceneId/execute - เรียกใช้ซีน
app.post('/api/scenes/:sceneId/execute', requireApiKey, async (req, res) => {
    try {
        const scene = await Scene.findById(req.params.sceneId);
        if (!scene || !scene.isActive) {
            return res.status(404).json({ error: 'Scene not found' });
        }
        
        // ส่งคำสั่งไปยังอุปกรณ์แต่ละตัวในซีน
        const results = [];
        for (const device of scene.devices) {
            try {
                await Command.findOneAndUpdate(
                    { device_id: device.deviceId, room: device.room },
                    { 
                        commands: { 
                            state: device.state,
                            ...device.properties 
                        },
                        timestamp: new Date() 
                    },
                    { upsert: true, new: true }
                );
                results.push({ deviceId: device.deviceId, status: 'success' });
            } catch (err) {
                results.push({ deviceId: device.deviceId, status: 'error', error: err.message });
            }
        }
        
        res.json({ success: true, scene: scene.name, results });
    } catch (err) {
        console.error('Execute scene error:', err);
        res.status(500).json({ error: err.message });
    }
});

// PUT /api/scenes/:sceneId - อัปเดตซีน
app.put('/api/scenes/:sceneId', async (req, res) => {
    try {
        const { name, description, icon, devices } = req.body;
        
        const scene = await Scene.findByIdAndUpdate(
            req.params.sceneId,
            { name, description, icon, devices },
            { new: true, runValidators: true }
        );
        
        if (!scene) {
            return res.status(404).json({ error: 'Scene not found' });
        }
        
        res.json({ success: true, scene });
    } catch (err) {
        console.error('Update scene error:', err);
        res.status(500).json({ error: err.message });
    }
});

// DELETE /api/scenes/:sceneId - ลบซีน
app.delete('/api/scenes/:sceneId', async (req, res) => {
    try {
        const scene = await Scene.findByIdAndUpdate(
            req.params.sceneId,
            { isActive: false },
            { new: true }
        );
        
        if (!scene) {
            return res.status(404).json({ error: 'Scene not found' });
        }
        
        res.json({ success: true, message: 'Scene deleted successfully' });
    } catch (err) {
        console.error('Delete scene error:', err);
        res.status(500).json({ error: err.message });
    }
});

// -----------------------------
// Statistics APIs
// -----------------------------

// GET /api/statistics/:userId - สถิติการใช้งาน
app.get('/api/statistics/:userId', async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        
        // นับจำนวนห้อง, อุปกรณ์, ซีน
        const roomCount = await Room.countDocuments({ userId: req.params.userId, isActive: true });
        const deviceCount = await Device.countDocuments({ userId: req.params.userId, isActive: true });
        const sceneCount = await Scene.countDocuments({ userId: req.params.userId, isActive: true });
        const unreadNotifications = await Notification.countDocuments({ 
            userId: req.params.userId, 
            isRead: false 
        });
        
        // สถิติการใช้งานอุปกรณ์
        const devicesByType = await Device.aggregate([
            { $match: { userId: new mongoose.Types.ObjectId(req.params.userId), isActive: true } },
            { $group: { _id: '$type', count: { $sum: 1 } } }
        ]);
        
        // สถิติ sensor data
        let sensorStats = {};
        if (startDate && endDate) {
            sensorStats = await SensorData.aggregate([
                {
                    $match: {
                        timestamp: {
                            $gte: new Date(startDate),
                            $lte: new Date(endDate)
                        }
                    }
                },
                {
                    $group: {
                        _id: '$room',
                        avgTemp: { $avg: '$temp' },
                        avgHumidity: { $avg: '$hum' },
                        count: { $sum: 1 }
                    }
                }
            ]);
        }
        
        res.json({
            summary: {
                roomCount,
                deviceCount,
                sceneCount,
                unreadNotifications
            },
            devicesByType,
            sensorStats
        });
    } catch (err) {
        console.error('Get statistics error:', err);
        res.status(500).json({ error: err.message });
    }
});

// -----------------------------
// Dashboard APIs
// -----------------------------

// GET /api/dashboard/:userId - ข้อมูลสำหรับ Dashboard
app.get('/api/dashboard/:userId', async (req, res) => {
    try {
        const userId = req.params.userId;
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        
        // สรุปข้อมูลทั่วไป
        const summary = {
            totalRooms: await Room.countDocuments({ userId, isActive: true }),
            totalDevices: await Device.countDocuments({ userId, isActive: true }),
            onlineDevices: await Device.countDocuments({ userId, status: 'online', isActive: true }),
            totalScenes: await Scene.countDocuments({ userId, isActive: true }),
            unreadNotifications: await Notification.countDocuments({ userId, isRead: false }),
            todayNotifications: await Notification.countDocuments({ 
                userId, 
                createdAt: { $gte: today } 
            })
        };
        
        // ข้อมูล Sensor ล่าสุดแต่ละห้อง
        const latestSensorData = await SensorData.aggregate([
            { $sort: { timestamp: -1 } },
            { $group: { 
                _id: '$room', 
                latestData: { $first: '$$ROOT' } 
            }},
            { $replaceRoot: { newRoot: '$latestData' } },
            { $limit: 10 }
        ]);
        
        // อุปกรณ์ที่ใช้งานล่าสุด
        const recentDevices = await Device.find({ 
            userId, 
            isActive: true,
            lastSeen: { $exists: true }
        })
        .sort({ lastSeen: -1 })
        .limit(5)
        .populate('roomId', 'name icon color');
        
        // การแจ้งเตือนล่าสุด
        const recentNotifications = await Notification.find({ userId })
            .sort({ createdAt: -1 })
            .limit(5);
        
        // สถานะห้องพร้อมอุณหภูมิและความชื้น
        const roomStatus = await Room.find({ userId, isActive: true })
            .sort({ name: 1 });
        
        const roomsWithSensorData = await Promise.all(roomStatus.map(async (room) => {
            const latestSensor = await SensorData.findOne({ room: room.name })
                .sort({ timestamp: -1 });
            
            const deviceCount = await Device.countDocuments({
                userId,
                room: room.name,
                isActive: true
            });
            
            const onlineDeviceCount = await Device.countDocuments({
                userId,
                room: room.name,
                status: 'online',
                isActive: true
            });
            
            return {
                ...room.toObject(),
                temperature: latestSensor?.temp || null,
                humidity: latestSensor?.hum || null,
                lightStatus: latestSensor?.light_status || null,
                doorStatus: latestSensor?.door_status || null,
                lastUpdate: latestSensor?.timestamp || null,
                deviceCount,
                onlineDeviceCount
            };
        }));
        
        // กราฟอุณหภูมิและความชื้น 24 ชั่วโมงล่าสุด
        const last24Hours = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        const hourlyData = await SensorData.aggregate([
            { $match: { timestamp: { $gte: last24Hours } } },
            {
                $group: {
                    _id: {
                        room: '$room',
                        hour: { $hour: '$timestamp' },
                        date: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp' } }
                    },
                    avgTemp: { $avg: '$temp' },
                    avgHumidity: { $avg: '$hum' },
                    count: { $sum: 1 }
                }
            },
            { $sort: { '_id.date': 1, '_id.hour': 1 } }
        ]);
        
        res.json({
            summary,
            rooms: roomsWithSensorData,
            latestSensorData,
            recentDevices,
            recentNotifications,
            hourlyData
        });
    } catch (err) {
        console.error('Get dashboard error:', err);
        res.status(500).json({ error: err.message });
    }
});

// GET /api/realtime/sensor/:room - ข้อมูล sensor แบบ real-time
app.get('/api/realtime/sensor/:room', async (req, res) => {
    try {
        const room = req.params.room;
        const { limit = 20 } = req.query;
        
        const data = await SensorData.find({ room })
            .sort({ timestamp: -1 })
            .limit(parseInt(limit));
        
        res.json(data);
    } catch (err) {
        console.error('Get realtime sensor error:', err);
        res.status(500).json({ error: err.message });
    }
});

// POST /api/bulk/commands - ส่งคำสั่งหลายอุปกรณ์พร้อมกัน
app.post('/api/bulk/commands', requireApiKey, async (req, res) => {
    try {
        const { commands } = req.body; // [{ device_id, room, command }, ...]
        
        if (!Array.isArray(commands)) {
            return res.status(400).json({ error: 'Commands must be an array' });
        }
        
        const results = [];
        
        for (const cmd of commands) {
            try {
                const { device_id, room, command } = cmd;
                
                if (!device_id || !room || command === undefined) {
                    results.push({ 
                        device_id, 
                        room, 
                        status: 'error', 
                        error: 'Missing required fields' 
                    });
                    continue;
                }
                
                await Command.findOneAndUpdate(
                    { device_id, room },
                    { commands: { state: command }, timestamp: new Date() },
                    { upsert: true, new: true }
                );
                
                results.push({ device_id, room, command, status: 'success' });
            } catch (err) {
                results.push({ 
                    device_id: cmd.device_id, 
                    room: cmd.room, 
                    status: 'error', 
                    error: err.message 
                });
            }
        }
        
        res.json({ success: true, results });
    } catch (err) {
        console.error('Bulk commands error:', err);
        res.status(500).json({ error: err.message });
    }
});

// GET /api/system/health - ตรวจสอบสุขภาพระบบ
app.get('/api/system/health', async (req, res) => {
    try {
        const dbStatus = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
        
        // นับข้อมูลในแต่ละ collection
        const collections = {
            users: await User.countDocuments(),
            rooms: await Room.countDocuments({ isActive: true }),
            devices: await Device.countDocuments({ isActive: true }),
            sensorData: await SensorData.countDocuments(),
            commands: await Command.countDocuments(),
            schedules: await Schedule.countDocuments({ enabled: true }),
            notifications: await Notification.countDocuments(),
            scenes: await Scene.countDocuments({ isActive: true })
        };
        
        // ตรวจสอบข้อมูลล่าสุด
        const latestSensor = await SensorData.findOne().sort({ timestamp: -1 });
        const latestCommand = await Command.findOne().sort({ timestamp: -1 });
        
        const systemInfo = {
            status: 'healthy',
            timestamp: new Date().toISOString(),
            database: {
                status: dbStatus,
                collections
            },
            latestActivity: {
                sensor: latestSensor?.timestamp || null,
                command: latestCommand?.timestamp || null
            },
            uptime: process.uptime(),
            memory: process.memoryUsage()
        };
        
        res.json(systemInfo);
    } catch (err) {
        console.error('System health check error:', err);
        res.status(500).json({ 
            status: 'unhealthy', 
            error: err.message,
            timestamp: new Date().toISOString()
        });
    }
});

// Helpful GET on /api/sensor to avoid browser confusion (ingest endpoint expects POST)
app.get('/api/sensor', (req, res) => {
    return res.json({
        error: 'Use POST to submit sensor data to this endpoint. For retrieval use GET /api/sensor/latest',
        methods: {
            POST: '/api/sensor (ingest, requires x-api-key header)',
            GET: '/api/sensor/latest (read back latest data)'
        }
    });
});

// POST /api/sensor_data → รับ JSON จาก ESP32
// Protect ingestion endpoint with API key middleware
app.post("/api/sensor", requireApiKey, async (req, res) => {
    // Immediately acknowledge the device so it can close the connection quickly.
    // Perform DB writes in background to avoid keeping the HTTP socket open and
    // to survive client disconnects (which can produce ECONNRESET).
    try {
        const data = req.body;
        console.log("Received sensor data (acknowledging early):", JSON.stringify(data));

        // Acknowledge quickly and let the client close the connection.
        res.setHeader("Connection", "close");
        res.json({ success: true, message: "Data received" });

        // Background save with retry/backoff. Do not await — handle errors internally.
        (async function saveWithRetry(payload) {
            const maxAttempts = 3;
            const baseDelayMs = 200; // exponential backoff base

            const entries = [];
                // Threshold for deciding Open vs Close from tcrt_value (can be overridden via env)
                const TCRT_THRESHOLD = parseInt(process.env.TCRT_THRESHOLD || '2000', 10);
                for (const [room, values] of Object.entries(payload.sensors || {})) {
                    // Compute door_status for Door/Object based on tcrt_value if available
                    let computedDoorStatus = null;
                    try {
                        if (room === 'Door/Object') {
                            const tcrt = Number(values.tcrt_value ?? 0);
                            computedDoorStatus = (tcrt >= TCRT_THRESHOLD) ? 'Open' : 'Close';
                        }
                    } catch (e) {
                        computedDoorStatus = null;
                    }

                    entries.push({
                        room: room,
                        temp: values.temp ?? 0,
                        hum: values.hum ?? 0,
                        // persist light status if provided by device
                        light_status: values.light_status ?? null,
                        // prefer explicit status if provided, otherwise use computed value for Door/Object
                        door_status: values.status ?? computedDoorStatus ?? null,
                        tcrt_value: values.tcrt_value ?? 0,
                        ultrasonic_cm: values.distance_cm ?? 0
                    });
                }

            for (let attempt = 1; attempt <= maxAttempts; attempt++) {
                try {
                    if (entries.length > 0) {
                        await SensorData.insertMany(entries, { ordered: false });
                    }
                    console.log(`Saved ${entries.length} sensor entries (attempt ${attempt})`);
                    break;
                } catch (err) {
                    console.error(`Error saving sensor data (attempt ${attempt}):`, err && err.message ? err.message : err);
                    if (attempt === maxAttempts) {
                        console.error("Max attempts reached — failed to save sensor data.");
                        break;
                    }
                    // Wait with exponential backoff before retrying
                    const delay = baseDelayMs * Math.pow(2, attempt - 1);
                    await new Promise((r) => setTimeout(r, delay));
                }
            }
        })(data).catch((err) => {
            // Catch any unexpected async errors in the IIFE
            console.error("Unexpected error in background save task:", err);
        });
    } catch (err) {
        console.error("Error processing incoming sensor request:", err);
        // If we can't even parse/acknowledge the request, try to respond with 400.
        try {
            if (!res.headersSent) {
                res.status(400).json({ success: false, error: (err && err.message) || String(err) });
            }
        } catch (e) {
            // If response fails (client already disconnected), just log and move on.
            console.warn("Failed to send error response (client may have disconnected):", e && e.message ? e.message : e);
        }
    }
});

// GET /api/sensor/latest → ข้อมูลล่าสุด 10 รายการ
app.get("/api/sensor/latest", async (req, res) => {
    try {
        const latestData = await SensorData.find().sort({ timestamp: -1 }).limit(10);
        res.json(latestData);
    } catch (err) {
        console.error("Error fetching latest data:", err);
        res.status(500).json({ error: err.message });
    }
});

// Health check endpoint for quick verification
app.get("/health", (req, res) => {
    res.json({ status: "ok", time: new Date().toISOString() });
});

// -----------------------------
// History and Search APIs
// -----------------------------

// GET /api/history/sensor - ประวัติข้อมูล sensor
app.get('/api/history/sensor', async (req, res) => {
    try {
        const { room, startDate, endDate, limit = 100, page = 1 } = req.query;
        
        let query = {};
        if (room) query.room = room;
        if (startDate && endDate) {
            query.timestamp = {
                $gte: new Date(startDate),
                $lte: new Date(endDate)
            };
        }
        
        const history = await SensorData.find(query)
            .sort({ timestamp: -1 })
            .limit(parseInt(limit))
            .skip((parseInt(page) - 1) * parseInt(limit));
        
        const total = await SensorData.countDocuments(query);
        
        res.json({
            history,
            pagination: {
                current: parseInt(page),
                limit: parseInt(limit),
                total,
                pages: Math.ceil(total / parseInt(limit))
            }
        });
    } catch (err) {
        console.error('Get sensor history error:', err);
        res.status(500).json({ error: err.message });
    }
});

// GET /api/history/commands - ประวัติการสั่งงาน
app.get('/api/history/commands', async (req, res) => {
    try {
        const { device_id, room, startDate, endDate, limit = 100, page = 1 } = req.query;
        
        let query = {};
        if (device_id) query.device_id = device_id;
        if (room) query.room = room;
        if (startDate && endDate) {
            query.timestamp = {
                $gte: new Date(startDate),
                $lte: new Date(endDate)
            };
        }
        
        const history = await Command.find(query)
            .sort({ timestamp: -1 })
            .limit(parseInt(limit))
            .skip((parseInt(page) - 1) * parseInt(limit));
        
        const total = await Command.countDocuments(query);
        
        res.json({
            history,
            pagination: {
                current: parseInt(page),
                limit: parseInt(limit),
                total,
                pages: Math.ceil(total / parseInt(limit))
            }
        });
    } catch (err) {
        console.error('Get command history error:', err);
        res.status(500).json({ error: err.message });
    }
});

// GET /api/search - ค้นหาข้อมูลทั่วไป
app.get('/api/search', async (req, res) => {
    try {
        const { q, type, userId } = req.query;
        
        if (!q) {
            return res.status(400).json({ error: 'Search query is required' });
        }
        
        const results = {};
        const searchRegex = new RegExp(q, 'i');
        
        // ค้นหาห้อง
        if (!type || type === 'rooms') {
            let roomQuery = { 
                $or: [
                    { name: searchRegex },
                    { description: searchRegex }
                ],
                isActive: true
            };
            if (userId) roomQuery.userId = userId;
            
            results.rooms = await Room.find(roomQuery).limit(10);
        }
        
        // ค้นหาอุปกรณ์
        if (!type || type === 'devices') {
            let deviceQuery = { 
                $or: [
                    { name: searchRegex },
                    { deviceId: searchRegex },
                    { type: searchRegex },
                    { room: searchRegex }
                ],
                isActive: true
            };
            if (userId) deviceQuery.userId = userId;
            
            results.devices = await Device.find(deviceQuery).limit(10);
        }
        
        // ค้นหาซีน
        if (!type || type === 'scenes') {
            let sceneQuery = { 
                $or: [
                    { name: searchRegex },
                    { description: searchRegex }
                ],
                isActive: true
            };
            if (userId) sceneQuery.userId = userId;
            
            results.scenes = await Scene.find(sceneQuery).limit(10);
        }
        
        // ค้นหาการแจ้งเตือน
        if (!type || type === 'notifications') {
            let notificationQuery = { 
                $or: [
                    { title: searchRegex },
                    { message: searchRegex }
                ]
            };
            if (userId) notificationQuery.userId = userId;
            
            results.notifications = await Notification.find(notificationQuery)
                .sort({ createdAt: -1 })
                .limit(10);
        }
        
        res.json({ query: q, results });
    } catch (err) {
        console.error('Search error:', err);
        res.status(500).json({ error: err.message });
    }
});

// GET /api/rooms -> ดึงรายการห้องทั้งหมดพร้อมข้อมูลล่าสุด (เก็บไว้เพื่อความเข้ากันได้)
app.get("/api/rooms", async (req, res) => {
    try {
        // ดึงห้องทั้งหมดจาก SensorData
        const rooms = await SensorData.aggregate([
            {
                $group: {
                    _id: "$room",
                    latestData: { $last: "$$ROOT" },
                    deviceCount: { $sum: 1 }
                }
            },
            {
                $project: {
                    room: "$_id",
                    temp: "$latestData.temp",
                    humidity: "$latestData.hum",
                    lightStatus: "$latestData.light_status",
                    doorStatus: "$latestData.door_status",
                    lastUpdate: "$latestData.timestamp",
                    deviceCount: 1,
                    _id: 0
                }
            }
        ]);
        
        res.json(rooms);
    } catch (err) {
        console.error("Error fetching rooms:", err);
        res.status(500).json({ error: err.message });
    }
});

// GET /api/devices -> ดึงรายการอุปกรณ์ทั้งหมด (เก็บไว้เพื่อความเข้ากันได้)
app.get("/api/devices", async (req, res) => {
    try {
        // ดึงอุปกรณ์ทั้งหมดจาก Commands
        const devices = await Command.aggregate([
            {
                $group: {
                    _id: "$device_id",
                    rooms: { $addToSet: "$room" },
                    latestCommand: { $last: "$$ROOT" }
                }
            },
            {
                $project: {
                    deviceId: "$_id",
                    rooms: 1,
                    lastCommand: "$latestCommand.commands",
                    lastUpdate: "$latestCommand.timestamp",
                    _id: 0
                }
            }
        ]);
        
        res.json(devices);
    } catch (err) {
        console.error("Error fetching devices:", err);
        res.status(500).json({ error: err.message });
    }
});

// -----------------------------
// Commands API
// POST /api/commands  -> mobile app/backend sets desired state for a device
// GET  /api/commands/:device_id -> device polls for latest commands
// Both endpoints require API key for simplicity and parity with ingest
// -----------------------------
app.post("/api/commands", requireApiKey, async (req, res) => {
    try {
        const body = req.body || {};
        const device_id = body.device_id;

        if (!device_id) return res.status(400).json({ error: 'device_id required' });

        // If body contains a single room command (room + command), upsert that room doc
        if (body.room && (body.command !== undefined)) {
            const room = body.room;
            const cmd = body.command;
            const doc = await Command.findOneAndUpdate(
                { device_id, room },
                { commands: { state: cmd }, timestamp: new Date() },
                { upsert: true, new: true, setDefaultsOnInsert: true }
            );
            console.log(`Saved command for ${device_id}/${room}:`, cmd);
            return res.json({ success: true, device_id, room, command: cmd });
        }

        // Otherwise, if body.commands is an object, treat each key as a room and upsert per-room docs
        if (body.commands && typeof body.commands === 'object') {
            const cmds = body.commands;
            const ops = [];
            for (const [room, val] of Object.entries(cmds)) {
                ops.push(Command.findOneAndUpdate(
                    { device_id, room },
                    { commands: { state: val }, timestamp: new Date() },
                    { upsert: true, new: true, setDefaultsOnInsert: true }
                ));
            }
            await Promise.all(ops);
            console.log(`Saved batch commands for ${device_id}:`, JSON.stringify(cmds));
            return res.json({ success: true, device_id, commands: body.commands });
        }

        return res.status(400).json({ error: 'Invalid payload. Provide { device_id, room, command } or { device_id, commands: {...} }' });
    } catch (err) {
        console.error("Error saving commands:", err && err.message ? err.message : err);
        res.status(500).json({ error: err.message || String(err) });
    }
});

app.get("/api/commands/:device_id", requireApiKey, async (req, res) => {
    try {
        const device_id = req.params.device_id;
        // find all room commands for this device and aggregate into a single map
            const docs = await Command.find({ device_id }).sort({ timestamp: -1 });
            if (!docs || docs.length === 0) return res.json({ device_id, commands: {} });

            // Merge commands returned from potentially mixed schemas:
            // - New schema: one document per (device_id, room) with commands: { state: ... }
            // - Legacy schema: single document per device with commands: { "6": "off", "7": "on" }
            const commands = {};
            let latestTs = null;
            for (const d of docs) {
                if (d.commands && typeof d.commands === 'object') {
                    // If this doc has an explicit room field, treat it as the new per-room doc
                    if (d.room) {
                        const state = (d.commands && d.commands.state !== undefined) ? d.commands.state : null;
                        commands[d.room] = state;
                    } else {
                        // Legacy shape: treat each key in d.commands as a room -> state mapping
                        for (const [rk, rv] of Object.entries(d.commands)) {
                            commands[rk] = rv;
                        }
                    }
                } else if (d.room) {
                    // Fallback: no commands object but a room exists
                    commands[d.room] = null;
                }

                if (!latestTs || d.timestamp > latestTs) latestTs = d.timestamp;
            }

            // Also evaluate any enabled schedules that should be active now and merge them
            try {
                const now = new Date();
                const hh = String(now.getHours()).padStart(2, '0');
                const mm = String(now.getMinutes()).padStart(2, '0');
                const curTime = `${hh}:${mm}`;
                const weekday = now.getDay(); // 0=Sun
                // Find schedules for this device that are enabled and match time and day
                const schedules = await Schedule.find({ device_id, enabled: true });
                for (const s of schedules) {
                    try {
                        if (s.time === curTime) {
                            if (!s.days || s.days.length === 0 || s.days.includes(weekday)) {
                                // schedules take precedence if they exist for the same room
                                commands[s.room] = s.state;
                            }
                        }
                    } catch (e) {
                        // ignore malformed schedule entries
                    }
                }
            } catch (e) {
                console.error('Schedule merge error:', e && e.message ? e.message : e);
            }

            return res.json({ device_id, commands, ts: latestTs });
    } catch (err) {
        console.error("Error fetching commands:", err);
        res.status(500).json({ error: err.message || String(err) });
    }
});

// -----------------------------
// Schedule management endpoints (protected)
// POST /api/schedules -> create schedule
app.post('/api/schedules', requireApiKey, async (req, res) => {
    try {
        const b = req.body || {};
        if (!b.device_id || !b.room || !b.time || !b.state) return res.status(400).json({ error: 'device_id, room, time, state required' });
        const s = new Schedule({ device_id: b.device_id, room: b.room, time: b.time, state: b.state, days: Array.isArray(b.days) ? b.days : [], enabled: b.enabled !== false });
        await s.save();
        return res.json({ success: true, schedule: s });
    } catch (e) {
        console.error('Create schedule error:', e);
        res.status(500).json({ error: e.message || String(e) });
    }
});

// GET /api/schedules/:device_id -> list schedules for device
app.get('/api/schedules/:device_id', requireApiKey, async (req, res) => {
    try {
        const device_id = req.params.device_id;
        const list = await Schedule.find({ device_id }).sort({ createdAt: -1 });
        res.json({ device_id, schedules: list });
    } catch (e) {
        console.error('List schedules error:', e);
        res.status(500).json({ error: e.message || String(e) });
    }
});

// PUT /api/schedules/:id -> update schedule
app.put('/api/schedules/:id', requireApiKey, async (req, res) => {
    try {
        const id = req.params.id;
        const body = req.body || {};
        const s = await Schedule.findByIdAndUpdate(id, { $set: body }, { new: true });
        res.json({ success: true, schedule: s });
    } catch (e) {
        console.error('Update schedule error:', e);
        res.status(500).json({ error: e.message || String(e) });
    }
});

// DELETE /api/schedules/:id -> remove schedule
app.delete('/api/schedules/:id', requireApiKey, async (req, res) => {
    try {
        const id = req.params.id;
        await Schedule.findByIdAndDelete(id);
        res.json({ success: true });
    } catch (e) {
        console.error('Delete schedule error:', e);
        res.status(500).json({ error: e.message || String(e) });
    }
});

// GET /api/stats - Database statistics
app.get('/api/stats', async (req, res) => {
    try {
        const stats = {
            totalUsers: await User.countDocuments(),
            totalRooms: await Room.countDocuments(),
            totalDevices: await Device.countDocuments(),
            totalNotifications: await Notification.countDocuments(),
            totalScenes: await Scene.countDocuments(),
            totalSchedules: await Schedule.countDocuments(),
            onlineDevices: await Device.countDocuments({ status: 'online' }),
            recentSensorData: await SensorData.countDocuments({
                timestamp: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } // Last 24 hours
            })
        };
        
        res.json({
            success: true,
            message: 'Database statistics retrieved successfully',
            data: stats,
            timestamp: new Date().toISOString()
        });
    } catch (err) {
        console.error('Stats error:', err);
        res.status(500).json({ 
            success: false,
            error: 'เกิดข้อผิดพลาดในการดึงข้อมูลสถิติ' 
        });
    }
});

// Start server bound to all interfaces on port 5000 (so devices on the LAN can reach it)
const HOST = process.env.HOST || '0.0.0.0';
const PORT = process.env.PORT || 5000;

const serverInstance = app.listen(PORT, HOST, () => {
    console.log(`Server listening on http://${HOST}:${PORT} (accessible from LAN)`);
});

// Export for tests
module.exports = { app, precreateCommandsFromSchedules };

