const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const { app } = require('../server');

let mongoServer;

beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    const mongoUri = mongoServer.getUri();
    process.env.MONGO_URI = mongoUri;
    process.env.API_KEY = 'test-api-key';
    
    if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
    }
    await mongoose.connect(mongoUri);
});

afterAll(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
});

afterEach(async () => {
    // Clean up database after each test
    const collections = mongoose.connection.collections;
    for (const key in collections) {
        const collection = collections[key];
        await collection.deleteMany();
    }
});

describe('API Tests', () => {
    let userId, roomId, deviceId;

    describe('User Management', () => {
        test('POST /api/users/register - should register a new user', async () => {
            const userData = {
                username: 'testuser',
                email: 'test@example.com',
                password: 'password123',
                firstName: 'Test',
                lastName: 'User'
            };

            const response = await request(app)
                .post('/api/users/register')
                .send(userData)
                .expect(201);

            expect(response.body.success).toBe(true);
            expect(response.body.user).toHaveProperty('username', userData.username);
            expect(response.body.user).toHaveProperty('email', userData.email);
            expect(response.body.user).not.toHaveProperty('password');
            
            userId = response.body.user._id;
        });

        test('POST /api/users/login - should login with correct credentials', async () => {
            // First register a user
            await request(app)
                .post('/api/users/register')
                .send({
                    username: 'testuser2',
                    email: 'test2@example.com',
                    password: 'password123'
                });

            const response = await request(app)
                .post('/api/users/login')
                .send({
                    username: 'testuser2',
                    password: 'password123'
                })
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.user).toHaveProperty('username', 'testuser2');
        });

        test('POST /api/users/login - should reject invalid credentials', async () => {
            const response = await request(app)
                .post('/api/users/login')
                .send({
                    username: 'nonexistent',
                    password: 'wrongpassword'
                })
                .expect(401);

            expect(response.body).toHaveProperty('error');
        });
    });

    describe('Room Management', () => {
        beforeEach(async () => {
            // Create a user first
            const userResponse = await request(app)
                .post('/api/users/register')
                .send({
                    username: 'roomtestuser',
                    email: 'roomtest@example.com',
                    password: 'password123'
                });
            userId = userResponse.body.user._id;
        });

        test('POST /api/rooms - should create a new room', async () => {
            const roomData = {
                name: 'ห้องทดสอบ',
                description: 'ห้องสำหรับทดสอบ',
                icon: 'test-icon',
                color: '#FF0000',
                userId: userId
            };

            const response = await request(app)
                .post('/api/rooms')
                .send(roomData)
                .expect(201);

            expect(response.body.success).toBe(true);
            expect(response.body.room).toHaveProperty('name', roomData.name);
            
            roomId = response.body.room._id;
        });

        test('GET /api/rooms/:userId - should get user rooms', async () => {
            // Create a room first
            await request(app)
                .post('/api/rooms')
                .send({
                    name: 'ห้องทดสอบ2',
                    userId: userId
                });

            const response = await request(app)
                .get(`/api/rooms/${userId}`)
                .expect(200);

            expect(Array.isArray(response.body)).toBe(true);
            expect(response.body.length).toBe(1);
            expect(response.body[0]).toHaveProperty('name', 'ห้องทดสอบ2');
        });
    });

    describe('Device Management', () => {
        beforeEach(async () => {
            // Create user and room
            const userResponse = await request(app)
                .post('/api/users/register')
                .send({
                    username: 'devicetestuser',
                    email: 'devicetest@example.com',
                    password: 'password123'
                });
            userId = userResponse.body.user._id;

            const roomResponse = await request(app)
                .post('/api/rooms')
                .send({
                    name: 'ห้องอุปกรณ์',
                    userId: userId
                });
            roomId = roomResponse.body.room._id;
        });

        test('POST /api/devices - should create a new device', async () => {
            const deviceData = {
                deviceId: 'TEST_ESP32_001',
                name: 'หลอดไฟทดสอบ',
                type: 'light',
                room: 'ห้องอุปกรณ์',
                roomId: roomId,
                userId: userId
            };

            const response = await request(app)
                .post('/api/devices')
                .send(deviceData)
                .expect(201);

            expect(response.body.success).toBe(true);
            expect(response.body.device).toHaveProperty('deviceId', deviceData.deviceId);
            
            deviceId = response.body.device.deviceId;
        });

        test('GET /api/devices/:userId - should get user devices', async () => {
            // Create a device first
            await request(app)
                .post('/api/devices')
                .send({
                    deviceId: 'TEST_ESP32_002',
                    name: 'อุปกรณ์ทดสอบ',
                    type: 'sensor',
                    room: 'ห้องอุปกรณ์',
                    userId: userId
                });

            const response = await request(app)
                .get(`/api/devices/${userId}`)
                .expect(200);

            expect(Array.isArray(response.body)).toBe(true);
            expect(response.body.length).toBe(1);
            expect(response.body[0]).toHaveProperty('deviceId', 'TEST_ESP32_002');
        });
    });

    describe('Commands API', () => {
        beforeEach(async () => {
            // Setup user and device
            const userResponse = await request(app)
                .post('/api/users/register')
                .send({
                    username: 'commandtestuser',
                    email: 'commandtest@example.com',
                    password: 'password123'
                });
            userId = userResponse.body.user._id;

            await request(app)
                .post('/api/devices')
                .send({
                    deviceId: 'TEST_ESP32_CMD',
                    name: 'อุปกรณ์คำสั่ง',
                    type: 'light',
                    room: 'ห้องคำสั่ง',
                    userId: userId
                });
        });

        test('POST /api/commands - should send command to device', async () => {
            const commandData = {
                device_id: 'TEST_ESP32_CMD',
                room: 'ห้องคำสั่ง',
                command: 'on'
            };

            const response = await request(app)
                .post('/api/commands')
                .set('x-api-key', 'test-api-key')
                .send(commandData)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.device_id).toBe(commandData.device_id);
        });

        test('GET /api/commands/:device_id - should get device commands', async () => {
            // Send a command first
            await request(app)
                .post('/api/commands')
                .set('x-api-key', 'test-api-key')
                .send({
                    device_id: 'TEST_ESP32_CMD',
                    room: 'ห้องคำสั่ง',
                    command: 'off'
                });

            const response = await request(app)
                .get('/api/commands/TEST_ESP32_CMD')
                .set('x-api-key', 'test-api-key')
                .expect(200);

            expect(response.body).toHaveProperty('device_id', 'TEST_ESP32_CMD');
            expect(response.body).toHaveProperty('commands');
            expect(response.body.commands).toHaveProperty('ห้องคำสั่ง', 'off');
        });
    });

    describe('Sensor Data API', () => {
        test('POST /api/sensor - should accept sensor data', async () => {
            const sensorData = {
                sensors: {
                    'ห้องทดสอบ': {
                        temp: 25.5,
                        hum: 60.2,
                        light_status: 'on'
                    },
                    'Door/Object': {
                        tcrt_value: 1500,
                        status: 'Close',
                        distance_cm: 10.5
                    }
                }
            };

            const response = await request(app)
                .post('/api/sensor')
                .set('x-api-key', 'test-api-key')
                .send(sensorData)
                .expect(200);

            expect(response.body.success).toBe(true);
        });

        test('GET /api/sensor/latest - should get latest sensor data', async () => {
            // Send sensor data first
            await request(app)
                .post('/api/sensor')
                .set('x-api-key', 'test-api-key')
                .send({
                    sensors: {
                        'ห้องทดสอบ': {
                            temp: 26.0,
                            hum: 55.0
                        }
                    }
                });

            // Wait a bit for data to be saved
            await new Promise(resolve => setTimeout(resolve, 100));

            const response = await request(app)
                .get('/api/sensor/latest')
                .expect(200);

            expect(Array.isArray(response.body)).toBe(true);
        });
    });

    describe('Health Check', () => {
        test('GET /health - should return healthy status', async () => {
            const response = await request(app)
                .get('/health')
                .expect(200);

            expect(response.body).toHaveProperty('status', 'ok');
            expect(response.body).toHaveProperty('time');
        });

        test('GET /api/system/health - should return system health', async () => {
            const response = await request(app)
                .get('/api/system/health')
                .expect(200);

            expect(response.body).toHaveProperty('status');
            expect(response.body).toHaveProperty('database');
            expect(response.body).toHaveProperty('timestamp');
        });
    });

    describe('Search API', () => {
        beforeEach(async () => {
            const userResponse = await request(app)
                .post('/api/users/register')
                .send({
                    username: 'searchtestuser',
                    email: 'searchtest@example.com',
                    password: 'password123'
                });
            userId = userResponse.body.user._id;

            // Create test data
            await request(app)
                .post('/api/rooms')
                .send({
                    name: 'ห้องค้นหา',
                    description: 'ห้องสำหรับทดสอบการค้นหา',
                    userId: userId
                });
        });

        test('GET /api/search - should search across data', async () => {
            const response = await request(app)
                .get('/api/search')
                .query({
                    q: 'ห้องค้นหา',
                    userId: userId
                })
                .expect(200);

            expect(response.body).toHaveProperty('query', 'ห้องค้นหา');
            expect(response.body).toHaveProperty('results');
            expect(response.body.results).toHaveProperty('rooms');
        });
    });
});