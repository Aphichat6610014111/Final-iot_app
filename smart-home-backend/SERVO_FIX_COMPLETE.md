# 🔧 Servo Fix - Complete Solution

## ❌ **ปัญหาที่เจอ:**
```
Received commands: {'FrontDoor': 'open'}
# ไม่มี log "FrontDoor: starting 360° OPEN rotation"
# = Servo ไม่ทำงาน!
```

## 🕵️ **สาเหตุ:**
```python
# Condition ใน main.py:
if not servo_running and last_servo_state != 'open':
    # จะทำงานเฉพาะเมื่อ last_servo_state ไม่ใช่ 'open'

# ปัญหา: หลัง auto-stop, last_servo_state ยังเป็น 'open' 
# ทำให้ไม่สามารถรันคำสั่ง 'open' ใหม่ได้
```

## ✅ **การแก้ไขที่ทำ:**

### **1. แก้ _stop_servo_immediate() (auto-stop):**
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
        last_servo_state = None  # ← FIX: Reset state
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

### **3. แก้ _emergency_stop() (FrontDoor handler):**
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
        print('EMERGENCY STOP: All servo state cleared - ready for next command')
    except Exception as e:
        print('EMERGENCY STOP error:', e)
        servo_running = False
        servo_start_time = None
        servo_target_time = None
        last_servo_state = None  # ← FIX: Reset แม้เกิด error
```

### **4. แก้ Global Error Handler:**
```python
except Exception as e:
    print('Servo auto-stop check error:', e)
    # Force stop on any error
    try:
        servo_running = False
        last_servo_state = None  # ← FIX: Reset state เมื่อเกิด error
        if servo_pwm is not None:
            duty = int(SERVO_STOP_US * 65535 // 20000)
            servo_pwm.duty_u16(duty)
    except Exception:
        pass
```

---

## 🔄 **Expected Behavior หลังแก้ไข:**

### **ก่อนแก้:**
```
# ครั้งที่ 1:
Received commands: {'FrontDoor': 'open'}
FrontDoor: starting 360° OPEN rotation
Servo 360° rotation complete - auto-stopping
# last_servo_state = 'open' (ไม่ถูก reset)

# ครั้งที่ 2:
Received commands: {'FrontDoor': 'open'}
# ไม่มี log เพิ่ม = ไม่ทำงาน เพราะ last_servo_state == 'open'
```

### **หลังแก้:**
```
# ครั้งที่ 1:
Received commands: {'FrontDoor': 'open'}
FrontDoor: starting 360° OPEN rotation
Servo 360° rotation complete - auto-stopping
Auto-stop: Servo state reset - ready for next command
# last_servo_state = None (ถูก reset แล้ว)

# ครั้งที่ 2:
Received commands: {'FrontDoor': 'open'}
FrontDoor: starting 360° OPEN rotation  # ← ควรเห็นบรรทัดนี้!
Servo started rotating open for 2.0s
```

---

## 🚀 **วิธีใช้งาน:**

### **1. Upload main.py ใหม่:**
1. Copy ไฟล์ main.py ที่แก้ไขแล้ว
2. Upload ไปยัง ESP32 ผ่าน Thonny/ampy/rshell
3. Restart ESP32

### **2. ทดสอบจากแอพ:**
1. เปิดแอพ Smart Home
2. ไปหน้าควบคุมประตู
3. กด "เปิดประตู" หลายครั้ง
4. ควรเห็น servo หมุนทุกครั้งที่กด

### **3. Monitor ผ่าน Serial:**
```
# ควรเห็น log แบบนี้:
Received commands: {'FrontDoor': 'open'}
FrontDoor: starting 360° OPEN rotation
Servo started rotating open for 2.0s (360° rotation) - will stop at XXX
Servo 360° rotation complete - auto-stopping (current=XXX, target=XXX)
Auto-stop: Servo state reset - ready for next command

# ครั้งต่อไป:
Received commands: {'FrontDoor': 'open'}
FrontDoor: starting 360° OPEN rotation  # ← ต้องเห็นบรรทัดนี้!
```

---

## 🧪 **การทดสอบ:**

### **Test Case 1: Open หลายครั้ง**
```
Command: open → open → open
Expected: ทุกครั้งควร servo หมุน
```

### **Test Case 2: Close หลายครั้ง**
```
Command: close → close → close  
Expected: ทุกครั้งควร servo หมุน
```

### **Test Case 3: Mixed Commands**
```
Command: open → close → open → stop → open
Expected: ทุกคำสั่งควรทำงาน
```

### **Test Case 4: Emergency Stop**
```
Command: open (ขณะหมุน) → stop
Expected: หยุดทันที, พร้อมรับคำสั่งใหม่
```

---

## 🔧 **Debug Commands (หากยังมีปัญหา):**

### **REPL Debug:**
```python
# เช็ค state ปัจจุบัน:
print('servo_running:', servo_running)
print('last_servo_state:', last_servo_state)
print('servo_target_time:', servo_target_time)

# Reset manual:
last_servo_state = None
servo_running = False
print('Manual reset complete')
```

### **Force Test:**
```python
# Test servo manual:
def test_servo():
    global servo_pwm, servo_current_pulse
    if servo_pwm:
        # Test open
        duty = int(2000 * 65535 // 20000)
        servo_pwm.duty_u16(duty)
        print('Manual servo test: OPEN')
        
test_servo()
```

---

## 📋 **สรุป:**

**ปัญหาแก้ไขแล้ว:** ✅ Reset `last_servo_state = None` ในทุก stop functions

**Expected Result:** Servo สามารถรันคำสั่งเดิมซ้ำได้ (เช่น open → open)

**Next Steps:**
1. Upload main.py ที่แก้ไขแล้ว
2. Restart ESP32
3. ทดสอบจากแอพ

**🎉 ตอนนี้ servo ควรทำงานได้ปกติแล้ว! กดเปิดประตูจากแอพได้ทุกครั้ง**