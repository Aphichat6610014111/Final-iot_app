# 🚪 Servo Door Control - Debug Analysis

## 🔍 ปัญหาที่พบจาก Log:

### **สาเหตุหลัก:**
```python
# จาก log:
FrontDoor: starting 360° OPEN rotation
Servo started rotating open for 2.0s (360° rotation) - will stop at 812569100.0
Servo 360° rotation complete - auto-stopping (current=812569100.00, target=812569100.00)

# หลังจากนั้น:
Polling for commands: http://192.168.1.198:5000/api/commands/esp32-01
Received commands: {'FrontDoor': 'open'}
# ไม่มี log "FrontDoor: starting 360° OPEN rotation" = ไม่ทำงาน!
```

### **สาเหตุ:**
```python
# ใน main.py บรรทัดที่เช็ค condition:
if not servo_running and last_servo_state != 'open':
    # จะทำงานเฉพาะเมื่อ last_servo_state ไม่ใช่ 'open'
```

**ปัญหา:** หลังจาก servo หมุนเสร็จ `last_servo_state` ยังคงเป็น `'open'` ทำให้ไม่สามารถรันคำสั่ง `open` ใหม่ได้

---

## ✅ วิธีแก้ไข

### **Solution 1: Reset last_servo_state หลัง auto-stop**

ใน function `_stop_servo_immediate()` ต้อง reset state:

```python
def _stop_servo_immediate():
    global servo_running, servo_start_time, servo_target_time, servo_pwm, servo_current_pulse, last_servo_state
    try:
        if servo_pwm is not None:
            duty = int(SERVO_STOP_US * 65535 // 20000)
            servo_pwm.duty_u16(duty)
            servo_current_pulse = SERVO_STOP_US
            print('Emergency servo stop - set to neutral')
        servo_running = False
        servo_start_time = None
        servo_target_time = None
        last_servo_state = None  # ← เพิ่มบรรทัดนี้!
    except Exception as e:
        print('Emergency stop error:', e)
        servo_running = False
        last_servo_state = None  # ← และบรรทัดนี้!
```

### **Solution 2: เปลี่ยน Logic เป็นแบบ Stateless**

แทนที่จะเช็ค `last_servo_state` ให้เช็คแค่ `servo_running`:

```python
if cmdstr in ('open', '1', 'on', 'true', 'high'):
    if not servo_running:  # ← ลบ "and last_servo_state != 'open'"
        print('FrontDoor: starting 360° OPEN rotation')
        ok = _start_servo_rotation('open')
        if ok:
            last_servo_state = 'open'
    elif servo_running:
        print('FrontDoor: servo already running, ignoring command')
```

---

## 🛠️ การแก้ไขที่แนะนำ

### **แนวทาง 1: Quick Fix (แนะนำ)**
เพิ่ม reset `last_servo_state = None` ใน auto-stop functions

### **แนวทาง 2: Robust Fix** 
เปลี่ยน logic เป็น stateless และเพิ่ม debounce timer

---

## 📝 Code Patch ที่ต้องแก้

### **1. แก้ _stop_servo_immediate():**
```python
def _stop_servo_immediate():
    global servo_running, servo_start_time, servo_target_time, servo_pwm, servo_current_pulse, last_servo_state
    try:
        if servo_pwm is not None:
            duty = int(SERVO_STOP_US * 65535 // 20000)
            servo_pwm.duty_u16(duty)
            servo_current_pulse = SERVO_STOP_US
            print('Auto-stop: Servo set to neutral')
        servo_running = False
        servo_start_time = None
        servo_target_time = None
        last_servo_state = None  # ← FIX: Reset state เพื่อให้รันได้ใหม่
        print('Auto-stop: Servo state reset - ready for next command')
    except Exception as e:
        print('Auto-stop error:', e)
        servo_running = False
        last_servo_state = None  # ← FIX: Reset แม้เกิด error
```

### **2. แก้ _stop_servo_emergency():**
```python
def _stop_servo_emergency():
    global servo_running, servo_start_time, servo_target_time, servo_pwm, servo_current_pulse, last_servo_state
    try:
        if servo_pwm is not None:
            duty = int(SERVO_STOP_US * 65535 // 20000)
            servo_pwm.duty_u16(duty)
            servo_current_pulse = SERVO_STOP_US
        servo_running = False
        servo_start_time = None
        servo_target_time = None
        last_servo_state = None  # ← FIX: Reset state
        print('Emergency servo stop executed - state reset')
    except Exception as e:
        print('Emergency stop error:', e)
        servo_running = False
        last_servo_state = None  # ← FIX: Reset แม้เกิด error
```

### **3. แก้ _emergency_stop() ใน FrontDoor handler:**
```python
def _emergency_stop():
    global servo_running, servo_start_time, servo_target_time, servo_pwm, servo_current_pulse, last_servo_state
    try:
        if servo_pwm is not None:
            duty = int(SERVO_STOP_US * 65535 // 20000)
            servo_pwm.duty_u16(duty)
            servo_current_pulse = SERVO_STOP_US
            print('EMERGENCY STOP: Servo set to neutral ({}us)'.format(SERVO_STOP_US))
        servo_running = False
        servo_start_time = None
        servo_target_time = None
        last_servo_state = None  # ← FIX: Reset state
        print('EMERGENCY STOP: All servo state cleared')
    except Exception as e:
        print('EMERGENCY STOP error:', e)
        servo_running = False
        servo_start_time = None
        servo_target_time = None
        last_servo_state = None  # ← FIX: Reset แม้เกิด error
```

---

## 🧪 ทดสอบหลังแก้ไข

### **Expected Log Flow:**
```python
# ครั้งที่ 1:
Received commands: {'FrontDoor': 'open'}
FrontDoor: starting 360° OPEN rotation
Servo started rotating open for 2.0s
Servo 360° rotation complete - auto-stopping
Auto-stop: Servo state reset - ready for next command

# ครั้งที่ 2 (ควรทำงานได้):
Received commands: {'FrontDoor': 'open'}  
FrontDoor: starting 360° OPEN rotation  # ← ควรเห็นบรรทัดนี้!
Servo started rotating open for 2.0s
```

### **Debug Commands:**
```python
# ใน REPL สำหรับ debug:
print('servo_running:', servo_running)
print('last_servo_state:', last_servo_state)
print('servo_target_time:', servo_target_time)
```

---

## 🚀 วิธีแก้ไขด่วน

### **Option 1: Upload main.py ใหม่**
1. แก้ไข main.py ตาม code patch ข้างบน
2. Upload ไปยัง ESP32
3. Restart ESP32

### **Option 2: REPL Command ชั่วคราว**
```python
# เชื่อมต่อ REPL และรันคำสั่ง:
last_servo_state = None
print('Servo state reset manually')
```

### **Option 3: Send 'stop' แล้ว 'open'**
1. ส่งคำสั่ง `FrontDoor: 'stop'` จากแอพ
2. รอ 1 วินาที
3. ส่งคำสั่ง `FrontDoor: 'open'` อีกครั้ง

---

## 📋 สรุปปัญหา

**Root Cause:** `last_servo_state` ไม่ถูก reset หลังจาก servo หยุดทำงาน

**Impact:** ไม่สามารถรันคำสั่งเดิมซ้ำได้ (เช่น open → open หรือ close → close)

**Solution:** Reset `last_servo_state = None` ในทุก stop functions

**Priority:** High - ส่งผลต่อการใช้งานจริง

**ตอนนี้ควรแก้ไข main.py และ upload ใหม่เพื่อให้ servo ทำงานได้ตามปกติ! 🔧**