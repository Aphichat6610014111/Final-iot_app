# main.py - MicroPython (ESP32)
# ปรับปรุง: เพิ่มการจัดการ WiFi ที่ทนทานขึ้น, queue ไฟล์, และการส่ง HTTP ที่ปลอดภัย

import time
import gc
import ujson as json
import uos
import network
import ntptime
import machine
from machine import Pin, I2C, ADC, time_pulse_us, PWM
import dht
import ssd1306

# ถ้า urequests ไม่อยู่ ให้ upload urequests.py ไปใน filesystem ของบอร์ด (หรือใช้ upip ถ้าเฟิร์มแวร์รองรับ)
try:
    import urequests
except Exception as e:
    print("Warning: urequests import failed:", e)
    urequests = None

# -------------------- Configuration --------------------
WIFI_SSID = "Somphit_2.4G"  # Change this to your phone's hotspot name for testing
WIFI_PASSWORD = "0812666042"  # Change this to your phone's hotspot password for testing
SERVER_IP = "192.168.1.198"    # IP ของเครื่อง backend (ตรงกับ Mobile App config)
# NOTE: If your PC's IPv4 changes, update this to the value shown by `ipconfig` for the Wi-Fi adapter.
# Alternative server IPs to try if main one fails - prefer the actual backend IP first  
# Prefer the explicit backend IP only to avoid trying the router address which usually won't accept API traffic
SERVER_IPS = [SERVER_IP]
SERVER_PORT = 5000  # Server listens on 5000 (see server.js)
API_KEY = "my-secret-key"
DEVICE_ID = "esp32-01"

SEND_INTERVAL = 30           # วินาทีระหว่างการส่งข้อมูล (เพิ่มเป็น 30s สำหรับ testing)
QUEUE_FILE = "send_queue.json"
MAX_QUEUE = 20               # จำกัดขนาดคิวในเครื่อง
HTTP_TIMEOUT = 60            # วินาที (socket timeout) - increased to reduce ETIMEDOUT on slow networks
SYNC_TIME = True             # พยายาม sync เวลา via NTP
# Toggle: enable a lightweight TCP connect pre-check before HTTP POST.
# Some MicroPython socket stacks can produce spurious ETIMEDOUT or ECONNRESET during a short connect;
# disable this pre-check (recommended) to let urequests manage its own timeouts if you see network issues.
ENABLE_TCP_PRECHECK = False
# How many times to retry the HTTP POST before giving up (simple exponential backoff)
SEND_RETRY = 5

# Thresholds (tune ให้เหมาะกับฮาร์ดแวร์ของคุณ)
TEMP_THRESHOLD = 32
HUM_THRESHOLD = 70
ULTRASONIC_THRESHOLD = 30
TCRT_THRESHOLD = 2000

# -------------------- Hardware setup (จากโค้ดเดิม) --------------------
dht_sensors = {
    "Bedroom": dht.DHT11(Pin(19)),
    "Living Room": dht.DHT11(Pin(23)),
    "Kitchen": dht.DHT11(Pin(4)),
}

trig = Pin(5, Pin.OUT)
echo = Pin(18, Pin.IN)

tcrt = ADC(Pin(34))
tcrt.atten(ADC.ATTN_11DB)
tcrt.width(ADC.WIDTH_12BIT)

BUTTON_PIN = 12

# -------------------- Servo (Front Door) configuration --------------------
# Use a PWM-capable pin that is not already used above. Adjust SERVO_PIN if needed.
# User reported GPIO16 not available; switch to GPIO2 (common PWM-capable pin).
SERVO_PIN = 2
# Pulse width range for 360-degree continuous rotation servo
SERVO_MIN_US = 500    # minimum pulse width
SERVO_MAX_US = 2500   # maximum pulse width
SERVO_STOP_US = 1500  # stop position (neutral)
SERVO_FORWARD_US = 2000   # forward rotation speed
SERVO_REVERSE_US = 1000   # reverse rotation speed
# Timing controls for 360-degree rotation
SERVO_ROTATION_TIME = 2.0  # seconds to complete 360 degrees
SERVO_MAX_RUN_TIME = 5.0   # maximum continuous run time (safety)
# How fast to step (microseconds) when moving for smoother motion
SERVO_STEP_US = 40

# Initialize servo PWM
try:
    servo_pwm = PWM(Pin(SERVO_PIN), freq=50)
    # Track current pulse in microseconds (start stopped)
    servo_current_pulse = SERVO_STOP_US
    # Apply stop position at startup
    try:
        # prefer duty_u16 if available
        duty = int(servo_current_pulse * 65535 // 20000)
        servo_pwm.duty_u16(duty)
    except Exception:
        try:
            duty = int(servo_current_pulse * 1023 // 20000)
            servo_pwm.duty(duty)
        except Exception:
            pass
    print('Servo PWM initialized on pin', SERVO_PIN)
except Exception as e:
    print('Failed to initialize servo PWM on pin', SERVO_PIN, e)
    servo_pwm = None
    servo_current_pulse = None

# Servo state tracking
last_servo_state = None  # 'open' | 'close' | None
servo_start_time = None  # Track when servo started moving
servo_running = False    # Is servo currently rotating
servo_target_time = None # When to stop servo

def detect_button_setup(pin_num, sample_count=16, sample_delay=0.03):
    """Attempt to auto-detect whether the button wiring expects an internal
    pull-up (button to GND) or pull-down (button to VCC).

    This version is more conservative: it uses a larger sample window and a
    strong-stability threshold (80%) to decide that a pull mode yields a
    stable idle reading. If both modes look stable it prefers PULL_UP.

    Returns a tuple (Pin object, active_level) where active_level is 0 for
    active-low, 1 for active-high.
    """
    def majority(vals):
        ones = sum(1 for v in vals if v)
        zeros = len(vals) - ones
        return 1 if ones > zeros else 0, max(ones, zeros) / float(len(vals))

    # Try pull-up first
    try:
        p_up = Pin(pin_num, Pin.IN, Pin.PULL_UP)
        vals_up = []
        for _ in range(sample_count):
            vals_up.append(p_up.value())
            time.sleep(sample_delay)
        idle_up, frac_up = majority(vals_up)
        stable_up = frac_up >= 0.8
    except Exception:
        p_up = None
        idle_up = 1
        stable_up = False

    # Try pull-down
    try:
        p_down = Pin(pin_num, Pin.IN, Pin.PULL_DOWN)
        vals_down = []
        for _ in range(sample_count):
            vals_down.append(p_down.value())
            time.sleep(sample_delay)
        idle_down, frac_down = majority(vals_down)
        stable_down = frac_down >= 0.8
    except Exception:
        p_down = None
        idle_down = 0
        stable_down = False

    # Prefer the mode that yielded a stable idle reading. If both stable, prefer PULL_UP.
    if stable_up and p_up is not None:
        try:
            print('Button detected: using PULL_UP (active low)')
        except Exception:
            pass
        return p_up, 0
    if stable_down and p_down is not None:
        try:
            print('Button detected: using PULL_DOWN (active high)')
        except Exception:
            pass
        return p_down, 1

    # Fallback: if only one Pin object created, use it with reasonable active level
    if p_up is not None:
        try:
            print('Button fallback: using PULL_UP (active low)')
        except Exception:
            pass
        return p_up, 0
    if p_down is not None:
        try:
            print('Button fallback: using PULL_DOWN (active high)')
        except Exception:
            pass
        return p_down, 1

    # Last resort: create input with no pull and assume active low
    try:
        p_none = Pin(pin_num, Pin.IN)
        try:
            print('Button fallback: no internal pull available; assuming active-low')
        except Exception:
            pass
        return p_none, 0
    except Exception as e:
        try:
            print('Failed to initialize button pin:', e)
        except Exception:
            pass
        raise


# Initialize the button with auto-detection
try:
    button, BUTTON_ACTIVE_LEVEL = detect_button_setup(BUTTON_PIN)
except Exception:
    # If detection failed, fall back to default conservative config
    try:
        button = Pin(BUTTON_PIN, Pin.IN, Pin.PULL_UP)
        BUTTON_ACTIVE_LEVEL = 0
    except Exception:
        button = Pin(BUTTON_PIN, Pin.IN)
        BUTTON_ACTIVE_LEVEL = 0

# Post-detection sanity sampling: read the pin a few times to determine the
# observed idle value and, if it disagrees with the detected active level,
# flip BUTTON_ACTIVE_LEVEL to match the observed wiring. This helps when the
# auto-detect can be misled by transient noise or unusual wiring.
try:
    sample_count = 8
    vals = []
    for _ in range(sample_count):
        try:
            vals.append(button.value())
        except Exception:
            vals.append(1)
        time.sleep(0.02)
    # majority vote for idle value
    ones = sum(1 for v in vals if v)
    idle = 1 if ones >= (sample_count // 2) else 0
    # If idle is 1, most likely button is active-low (pressed -> 0)
    inferred_active = 0 if idle == 1 else 1
    if inferred_active != BUTTON_ACTIVE_LEVEL:
        try:
            print('Button active-level mismatch: detected', BUTTON_ACTIVE_LEVEL, 'observed idle', idle, '-> switching to', inferred_active)
        except Exception:
            pass
        BUTTON_ACTIVE_LEVEL = inferred_active
    # initialize previous_button_state to the observed idle to avoid false edge
    try:
        previous_button_state = idle
    except Exception:
        # previous_button_state may be set later; ignore errors
        pass
except Exception as e:
    try:
        print('Button post-detect sampling failed:', e)
    except Exception:
        pass

led_system = Pin(25, Pin.OUT)
led_alert = Pin(26, Pin.OUT)
led_ultrasonic = Pin(27, Pin.OUT)
led_reserved = Pin(32, Pin.OUT)
led_door = Pin(33, Pin.OUT)

# Relay pins for bulbs 6-8 (adjust pins to match your wiring)
relay_bulb_6 = Pin(13, Pin.OUT)
relay_bulb_7 = Pin(14, Pin.OUT)
relay_bulb_8 = Pin(15, Pin.OUT)

# Map logical bulb ids to relay Pin objects
RELAYS = {
    6: relay_bulb_6,
    7: relay_bulb_7,
    8: relay_bulb_8,
}

# Map room names (case-insensitive) to relay numbers so the device can accept
# commands keyed by room name (e.g. 'Living Room': 'on') as well as legacy numeric keys.
ROOM_TO_RELAY = {
    'living room': 6,
    'kitchen': 7,
    'bedroom': 8,
}

# (Previously supported ignore list removed.)

# Track last-known light states per proper-room-name (used for payloads and display)
light_states = {}
for _name in dht_sensors.keys():
    light_states[_name] = 'off'

i2c = I2C(0, scl=Pin(22), sda=Pin(21))
oled = ssd1306.SSD1306_I2C(128, 64, i2c)

# Track wifi connection status separately so we can reflect it on an indicator LED
wifi_connected = False

# -------------------- Logical bulb configuration --------------------
# Map logical bulb numbers (1..8) to either status LEDs or relay outputs.
# Bulbs 1-5 are system indicators (LEDs). Bulb 5 is intentionally left
# mapped to the existing `led_door` pin and its behavior is NOT changed.
LOGICAL_BULBS = {
    1: { 'name': 'Power',         'type': 'led',   'pin': led_system },    # 🟢 Power
    2: { 'name': 'Sensor Alert',  'type': 'led',   'pin': led_alert },     # 🟡 Sensor Alert
    3: { 'name': 'Relay Output',  'type': 'led',   'pin': led_ultrasonic },# 🔴 Relay activity indicator
    4: { 'name': 'Connection',    'type': 'led',   'pin': led_reserved },   # 🔵 Network/Connection
    5: { 'name': 'Mode',          'type': 'led',   'pin': led_door },       # 🟣 Mode (KEEP AS-IS)
    6: { 'name': 'Room 1 Light',  'type': 'relay', 'pin': relay_bulb_6 },  # 🟤 Living Room
    7: { 'name': 'Room 2 Light',  'type': 'relay', 'pin': relay_bulb_7 },  # 🟠 Kitchen
    8: { 'name': 'Room 3 Light',  'type': 'relay', 'pin': relay_bulb_8 },  # ⚪ Bedroom
}

def set_logical_bulb(bulb_num, state):
    """Set a logical bulb (1-8). `state` is truthy for ON, falsy for OFF.
    This helper simply writes the corresponding Pin; it does not change any
    high-level logic elsewhere in the firmware. Bulb 5 is intentionally
    mapped to `led_door` and this helper will not alter other code paths
    that also drive that LED.
    """
    info = LOGICAL_BULBS.get(bulb_num)
    if not info:
        print('Unknown logical bulb:', bulb_num)
        return
    try:
        pin = info.get('pin')
        if pin is None:
            return
        pin.value(1 if state else 0)
    except Exception as e:
        print('Failed to set logical bulb', bulb_num, e)


# -------------------- Utilities --------------------
def connect_wifi(ssid, pwd, timeout=20, max_retries=4, toggle_recovery=True):
    """Robust WiFi connect for MicroPython.
    Uses isconnected()/ifconfig() to determine success. Toggles interface on failures to recover driver state.
    Returns True if connected and has IP, otherwise False.
    """
    import network, time
    sta = network.WLAN(network.STA_IF)
    attempt = 0
    while attempt < max_retries:
        attempt += 1
        try:
            if not sta.active():
                print("Activating STA interface")
                sta.active(True)
                time.sleep(0.2)
            # clear previous state
            try:
                sta.disconnect()
            except Exception:
                pass
            time.sleep(0.2)

            print("Connecting attempt", attempt, "to", ssid)

            # debug: list nearby APs (SSID, RSSI)
            try:
                aps = sta.scan()
                print("Nearby APs:", [(a[0].decode(), a[3]) for a in aps])
            except Exception as e:
                print("scan() failed:", e)

            sta.connect(ssid, pwd)
            start = time.time()
            while time.time() - start < timeout:
                try:
                    connected = sta.isconnected()
                except Exception as e:
                    print("isconnected() error:", e)
                    connected = False
                try:
                    cfg = sta.ifconfig() if connected else None
                except Exception as e:
                    cfg = None
                try:
                    st = sta.status()
                except Exception:
                    st = None
                print("  status():", st, " isconnected:", connected, " ifconfig:", cfg)
                if connected and cfg and cfg[0] != '0.0.0.0':
                    print("WiFi connected:", cfg)
                    return True
                time.sleep(0.6)

            print("Connect attempt timed out")
        except OSError as e:
            print("OSError during connect:", e)
        except Exception as e:
            print("Unexpected error during connect:", e)

        # toggle interface to recover internal driver state
        if toggle_recovery:
            try:
                print("Toggling STA interface to recover")
                sta.active(False)
                time.sleep(1)
                sta.active(True)
                time.sleep(0.2)
            except Exception as e:
                print("Error toggling interface:", e)

        time.sleep(1)

    print("All WiFi connect attempts failed")
    return False


def try_sync_time():
    for attempt in range(1, 4):
        try:
            ntptime.settime()
            print("Time synced:", time.localtime())
            return True
        except Exception as e:
            print("NTP sync failed (attempt {}):".format(attempt), e)
            # If ETIMEDOUT, give helpful message
            try:
                if hasattr(e, 'args') and e.args and isinstance(e.args[0], int) and e.args[0] == 116:
                    print("NTP timeout (ETIMEDOUT). Check network connectivity and NTP reachability.")
            except Exception:
                pass
            try:
                time.sleep(1 * attempt)
            except Exception:
                pass
    return False


# -------------------- Button helpers (boot and runtime long-press) --------------------
def is_button_held(duration_s=2):
    """Return True if button is held (active low) for at least duration_s seconds."""
    try:
        if button.value() != BUTTON_ACTIVE_LEVEL:
            return False
        start = time.time()
        while time.time() - start < duration_s:
            if button.value() != BUTTON_ACTIVE_LEVEL:
                return False
            time.sleep(0.05)
        return True
    except Exception as e:
        print("Button hold check failed:", e)
        return False


def repl_button_sample(interval_s=0.2, samples=50):
    """REPL helper: sample and print button.value() repeatedly for debugging wiring/logic."""
    try:
        import time
        for i in range(samples):
            print('sample', i, 'value', button.value())
            time.sleep(interval_s)
    except Exception as e:
        print('repl_button_sample error', e)



# -------------------- WiFi config persistence and AP fallback --------------------
WIFI_CONFIG_FILE = "wifi_config.json"

def load_wifi_config():
    try:
        with open(WIFI_CONFIG_FILE, "r") as f:
            cfg = json.load(f)
            return cfg.get("ssid"), cfg.get("password")
    except Exception:
        return None, None

def save_wifi_config(ssid, password):
    try:
        with open(WIFI_CONFIG_FILE, "w") as f:
            json.dump({"ssid": ssid, "password": password}, f)
            print("Saved wifi config")
            return True
    except Exception as e:
        print("Failed to save wifi config:", e)
        return False

def start_config_ap(ap_ssid="esp32-config", ap_password=None, timeout=300):
    """Start AP mode and serve a simple web page to configure WiFi credentials.
    Returns when credentials are saved to wifi_config.json or timeout reached.
    """
    import socket, network, time
    ap = network.WLAN(network.AP_IF)
    if not ap.active():
        ap.active(True)
    # If password provided and long enough, set secure AP; else open AP
    if ap_password and len(ap_password) >= 8:
        ap.config(essid=ap_ssid, password=ap_password)
    else:
        ap.config(essid=ap_ssid)
    print("Started AP:", ap_ssid, "ip:", ap.ifconfig())

    addr = socket.getaddrinfo('0.0.0.0', 80)[0][-1]
    s = socket.socket()
    s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    s.bind(addr)
    s.listen(1)
    s.settimeout(1)

    form = """
<html>
  <head><title>ESP32 WiFi Setup</title></head>
  <body>
    <h2>Configure WiFi</h2>
    <form method="POST" action="/save">
      SSID:<br><input name="ssid" type="text"><br>
      Password:<br><input name="password" type="password"><br>
      <input type="submit" value="Save">
    </form>
  </body>
</html>
"""

    start = time.time()
    saved = False
    try:
        while time.time() - start < timeout and not saved:
            try:
                cl, addr = s.accept()
            except Exception:
                time.sleep(0.1)
                continue
            print('Client connected from', addr)
            cl_file = cl.makefile('rwb', 0)
            try:
                line = cl_file.readline()
                if not line:
                    cl.close()
                    continue
                # read request headers
                request_line = line.decode()
                method = request_line.split(' ')[0]
                # read headers
                content_length = 0
                while True:
                    h = cl_file.readline().decode().strip()
                    if not h:
                        break
                    if h.lower().startswith('content-length:'):
                        try:
                            content_length = int(h.split(':',1)[1].strip())
                        except Exception:
                            content_length = 0
                body = b''
                if content_length:
                    body = cl_file.read(content_length)

                if method == 'POST' and request_line.find('/save') != -1:
                    # parse form-urlencoded body
                    try:
                        pairs = body.decode().split('&')
                        data = {}
                        for p in pairs:
                            if '=' in p:
                                k,v = p.split('=',1)
                                data[k] = v.replace('+',' ')
                        ssid = data.get('ssid')
                        password = data.get('password')
                        if ssid:
                            save_wifi_config(ssid, password)
                            saved = True
                            resp = 'HTTP/1.0 200 OK\r\nContent-type: text/html\r\n\r\n' + '<html><body><h3>Saved. Rebooting...</h3></body></html>'
                            cl.send(resp)
                            time.sleep(1)
                            cl.close()
                            break
                    except Exception as e:
                        print('Form parse error', e)
                # default: serve form
                resp = 'HTTP/1.0 200 OK\r\nContent-type: text/html\r\n\r\n' + form
                cl.send(resp)
                cl.close()
            except Exception as e:
                print('Client handling error', e)
                try:
                    cl.close()
                except Exception:
                    pass
    finally:
        try:
            s.close()
        except Exception:
            pass
        print('Stopping AP server')
    # if saved, reboot to apply
    if saved:
        print('Configuration saved, rebooting...')
        time.sleep(1)
        machine.reset()
    else:
        print('AP config timeout or not saved')
        return False



def iso_timestamp():
    tm = time.localtime()
    return "{:04d}-{:02d}-{:02d}T{:02d}:{:02d}:{:02d}Z".format(tm[0], tm[1], tm[2], tm[3], tm[4], tm[5])


def read_dht_safe(sensor):
    # Retry a few times on transient errors (ETIMEDOUT etc.)
    for attempt in range(1, 4):
        try:
            sensor.measure()
            t = sensor.temperature()
            h = sensor.humidity()
            if t is None: t = 0.0
            if h is None: h = 0.0
            if not (-20 <= t <= 80): t = 0.0
            if not (0 <= h <= 100): h = 0.0
            return float(t), float(h)
        except Exception as e:
            print("DHT read error (attempt {}):".format(attempt), e)
            # small delay between retries
            try:
                time.sleep(0.5 * attempt)
            except Exception:
                pass
    return 0.0, 0.0


def read_ultrasonic():
    try:
        trig.value(0)
        time.sleep_us(5)
        trig.value(1)
        time.sleep_us(10)
        trig.value(0)
        pulse = time_pulse_us(echo, 1, 60000)  # timeout 60ms
        if pulse is None or pulse <= 0:
            return 300.0
        distance = pulse / 58.0
        return min(distance, 300.0)
    except Exception as e:
        print("Ultrasonic error:", e)
        return 300.0


def read_tcrt():
    try:
        return tcrt.read()
    except Exception as e:
        print("TCRT read error:", e)
        return 0

# Simple file-backed queue for failed payloads
def load_queue():
    try:
        with open(QUEUE_FILE, "r") as f:
            data = json.load(f)
            if isinstance(data, list):
                return data
    except Exception:
        pass
    return []


def save_queue(q):
    try:
        with open(QUEUE_FILE, "w") as f:
            json.dump(q[-MAX_QUEUE:], f)
    except Exception as e:
        print("Queue save error:", e)


def push_queue(payload):
    q = load_queue()
    q.append(payload)
    if len(q) > MAX_QUEUE:
        q = q[-MAX_QUEUE:]
    save_queue(q)


def pop_queue():
    q = load_queue()
    if not q:
        return None
    payload = q.pop(0)
    save_queue(q)
    return payload

# Send payload by HTTP POST (with safer handling of urequests result)
def send_payload(payload):
    gc.collect()
    if urequests is None:
        print("Cannot send payload: urequests not available")
        return False
    
    # Try multiple server IPs
    for server_ip in SERVER_IPS:
        print("Attempting to send to server:", server_ip)
        success = try_send_to_server(payload, server_ip)
        if success:
            return True
    return False

def try_send_to_server(payload, server_ip):
    url = "http://{}:{}/api/sensor".format(server_ip, SERVER_PORT)
    # Ensure we send the x-api-key header to authenticate with the server
    if not API_KEY or API_KEY == 'my-secret-key':
        print("Warning: Using default API_KEY. Consider changing API_KEY in main.py and setting API_KEY environment variable on server for production.")
    headers = {"Content-Type": "application/json", "x-api-key": API_KEY}
    # Some MicroPython builds don't provide usocket.setdefaulttimeout.
    # Prefer passing timeout to urequests.post when available.

    # Optional: Quick TCP pre-check to fail fast if server/port unreachable
    if ENABLE_TCP_PRECHECK:
        try:
            import usocket
            # Attempt to print local interface info for diagnostics (may fail on some builds)
            try:
                import network
                sta = network.WLAN(network.STA_IF)
                try:
                    local_ip = sta.ifconfig()
                    print("Local ifconfig:", local_ip)
                    print("Attempting to connect from {} to {}:{}".format(local_ip[0], server_ip, SERVER_PORT))
                except Exception:
                    pass
            except Exception:
                pass

            sock = usocket.socket()
            sock.settimeout(3)
            try:
                sock.connect((server_ip, SERVER_PORT))
                sock.close()
                print("TCP pre-check succeeded to {}:{}".format(server_ip, SERVER_PORT))
            except Exception as e:
                try:
                    sock.close()
                except Exception:
                    pass
                # Extra diagnostics: if SERVER_IP is a hostname, try to resolve it
                try:
                    ai = usocket.getaddrinfo(server_ip, SERVER_PORT)
                    print("getaddrinfo returned:", ai)
                except Exception as ai_e:
                    print("getaddrinfo failed:", ai_e)
                print("TCP pre-check failed:", e)
                return False
        except Exception as e:
            # usocket may not be available; continue and let urequests handle timeouts
            print("TCP pre-check not available or failed to create socket:", e)

    res = None
    # Try sending with a small retry loop and improved logging. Let urequests handle timeouts.
    try:
        print("Sending HTTP POST to:", url)
        for attempt in range(1, SEND_RETRY + 1):
            try:
                # first try passing timeout to urequests (many urequests variants accept it)
                try:
                    res = urequests.post(url, data=json.dumps(payload), headers=headers, timeout=HTTP_TIMEOUT)
                except TypeError:
                    # urequests implementation may not accept timeout kwarg -> fallback
                    res = urequests.post(url, data=json.dumps(payload), headers=headers)

                # urequests on some ports uses .status, on others .status_code
                status = None
                try:
                    status = res.status_code
                except Exception:
                    try:
                        status = res.status
                    except Exception:
                        status = None
                text = None
                try:
                    text = res.text
                except Exception:
                    try:
                        text = res.content
                    except Exception:
                        text = ''

                print("HTTP POST attempt", attempt, "-> status:", status, "text:", text)
                try:
                    res.close()
                except Exception:
                    pass

                # consider 2xx as success
                if isinstance(status, int) and 200 <= status < 300:
                    return True
                if status is None and isinstance(text, str) and 'success' in text.lower():
                    return True

                # otherwise, prepare to retry
                if attempt < SEND_RETRY:
                    wait = 0.2 * (2 ** (attempt - 1))
                    print("Retrying HTTP POST after", wait, "s")
                    time.sleep(wait)
                    continue
                return False
            except Exception as e:
                # More detailed exception logging for diagnostics
                try:
                    print("HTTP POST attempt", attempt, "failed with:", repr(e))
                except Exception:
                    print("HTTP POST attempt", attempt, "failed")
                # If it's a timeout (Errno 116) or similar, print guidance
                try:
                    import errno
                    if hasattr(e, 'args') and e.args and isinstance(e.args[0], int) and e.args[0] == 116:
                        print("Detected ETIMEDOUT (116). Check server IP, firewall, and ensure server is reachable from ESP32.")
                except Exception:
                    pass
                if res:
                    try:
                        res.close()
                    except Exception:
                        pass
                if attempt < SEND_RETRY:
                    wait = 0.2 * (2 ** (attempt - 1))
                    print("Waiting", wait, "s before next attempt")
                    time.sleep(wait)
                    continue
                return False
    finally:
        gc.collect()

# -------------------- Build payload from sensors --------------------
def build_payload(send_all=True):
    payload = {
        "device_id": DEVICE_ID,
        "sensors": {},
        "ts": iso_timestamp()
    }
    # read all DHT sensors
    for name, sensor in dht_sensors.items():
        t, h = read_dht_safe(sensor)
        # include last-known light status if available
        ls = None
        try:
            ls = light_states.get(name, None)
        except Exception:
            ls = None
        payload["sensors"][name] = {"temp": t, "hum": h, "status": None, "light_status": ls}
    # door/object group
    tcrt_val = read_tcrt()
    dist = read_ultrasonic()
    payload["sensors"]["Door/Object"] = {"tcrt_value": int(tcrt_val), "distance_cm": float(dist)}
    return payload

# -------------------- OLED / LED display helper (ย่อจากของเดิม) --------------------
def display_short(payload):
    oled.fill(0)
    try:
        s = list(payload["sensors"].items())[0]
        name, vals = s
        oled.text(name, 0, 0)
        oled.text("T:{:.1f} H:{:.0f}".format(vals.get("temp",0), vals.get("hum",0)), 0, 10)
        oled.text("US:{:.1f}cm".format(payload["sensors"]["Door/Object"]["distance_cm"]), 0, 20)
    except Exception:
        oled.text("No data", 0, 0)
    oled.show()


# -------------------- OLED modes and display helpers (integrate provided UI) --------------------
modes = list(dht_sensors.keys()) + ["Door/Object"]
current_mode = 0
last_press = 0
debounce_time = 300  # ms
# Track previous raw button state for edge detection (helps with debouncing)
try:
    previous_button_state = button.value()
except Exception:
    previous_button_state = 1 if BUTTON_ACTIVE_LEVEL == 0 else 0

door_open_requested = False
DEBUG_DOOR_LOG = True  # Set to True to print US/TCRT readings to serial while in Door/Object mode

def update_leds(temp=None, hum=None, distance=None, tcrt_value=None):
    global current_mode, door_open_requested
    # LED Temp/Humidity Alert สำหรับโหมด DHT
    if modes and current_mode in range(len(dht_sensors)) and temp is not None and hum is not None:
        try:
            led_alert.value(1 if (temp >= TEMP_THRESHOLD or hum > HUM_THRESHOLD) else 0)
        except Exception:
            pass

    # LED Ultrasonic & TCRT - update whenever values are provided (not only when in Door/Object mode)
    if distance is not None:
        try:
            led_ultrasonic.value(1 if distance < ULTRASONIC_THRESHOLD else 0)
            # Reflect this on logical bulb 3 (Room/Relay activity indicator)
            try:
                set_logical_bulb(3, distance < ULTRASONIC_THRESHOLD)
            except Exception:
                pass
        except Exception:
            pass
    if tcrt_value is not None:
        try:
            # Determine whether TCRT indicates open
            trigtcrt = (tcrt_value >= TCRT_THRESHOLD)
            # Light the reserved LED either when TCRT triggers or when WiFi is connected
            try:
                led_reserved.value(1 if (trigtcrt or wifi_connected) else 0)
            except Exception:
                pass
            # Preserve door open requested behavior based solely on TCRT
            if trigtcrt:
                door_open_requested = True
            else:
                door_open_requested = False
        except Exception:
            pass
    try:
        led_door.value(1 if door_open_requested else 0)
    except Exception:
        pass

def display_oled(payload, mode_name):
    """Display sensor data on OLED by mode, using already-built payload to avoid extra sensor reads."""
    global door_open_requested
    oled.fill(0)
    try:
        # Treat Door/Object specially; other names are DHT sensor rooms
        if mode_name != "Door/Object" and mode_name in payload.get("sensors", {}):
            # DHT mode: show only Temp and Humidity for the selected room
            vals = payload["sensors"][mode_name]
            temp = vals.get("temp", 0)
            hum = vals.get("hum", 0)
            oled.text(mode_name, 0, 0)
            oled.text("Temp: {:.1f}C".format(temp), 0, 10)
            oled.text("Hum: {:.1f}%".format(hum), 0, 20)
            # Show per-room light status (from payload's light_status)
            try:
                ls = vals.get("light_status", None)
                if isinstance(ls, str):
                    ls_norm = ls.strip().lower()
                    light_text = "LightStatus: {}".format("ON" if ls_norm == 'on' else "OFF" if ls_norm == 'off' else ls)
                else:
                    light_text = "LightStatus: N/A"
                oled.text(light_text, 0, 30)
            except Exception:
                # don't let display fail because of missing/malformed field
                oled.text("LightStatus: N/A", 0, 30)
            update_leds(temp=temp, hum=hum)
        else:
            # Door/Object mode - format exactly as requested
            try:
                obj = payload["sensors"].get("Door/Object", {})
                tcrt_value = int(obj.get("tcrt_value", 0))
                distance = float(obj.get("distance_cm", 300.0))
            except Exception:
                tcrt_value = 0
                distance = 300.0
            # Update LEDs according to these readings
            update_leds(distance=distance, tcrt_value=tcrt_value)
            if DEBUG_DOOR_LOG:
                try:
                    print('Door/Object readings - distance:', distance, 'cm, tcrt:', tcrt_value)
                except Exception:
                    pass
            # Display lines: Door, US, TCRT
            oled.text("Door: {}".format("OPEN" if door_open_requested else "CLOSED"), 0, 0)
            oled.text("US: {:.1f} cm".format(distance), 0, 10)
            oled.text("TCRT: {}".format(tcrt_value), 0, 20)
    except Exception as e:
        try:
            oled.text("Display error", 0, 0)
            oled.text(str(e), 0, 10)
        except Exception:
            pass
    oled.show()

# -------------------- Main --------------------
led_system.value(1)
last_send = 0
last_command_poll = 0
# How often to poll server for commands. Lower = faster reaction to remote commands (more network load).
COMMAND_POLL_INTERVAL = 1  # seconds - reduced for faster light on/off responsiveness

# Connect WiFi at start
ssid_saved, pwd_saved = load_wifi_config()
connected = False
# NOTE: Button used only for short-press OLED mode switching.
# Disable boot-time AP entry via button to avoid accidental AP startup.
# If you need to re-enable entering AP mode by holding the button at boot,
# uncomment the block below.
# try:
#     if is_button_held(duration_s=2):
#         print("Button held at boot — entering AP config mode")
#         try:
#             start_config_ap()
#         except Exception as e:
#             print("Failed to start AP config from boot button:", e)
# except Exception as e:
#     print("Boot-time button check failed:", e)
if ssid_saved:
    print("Found saved WiFi config:", ssid_saved)
    try:
        connected = connect_wifi(ssid_saved, pwd_saved, timeout=20)
        if connected:
            try:
                wifi_connected = True
            except Exception:
                pass
    except Exception as e:
        print("Error while connecting saved config:", e)
else:
    print("No saved WiFi config")

if not connected and WIFI_SSID:
    print("Trying default WIFI_SSID:", WIFI_SSID)
    try:
        connected = connect_wifi(WIFI_SSID, WIFI_PASSWORD, timeout=20)
        if connected:
            try:
                wifi_connected = True
            except Exception:
                pass
    except Exception as e:
        print("Error while connecting default config:", e)

if connected:
    if SYNC_TIME:
        try_sync_time()
else:
    print("Failed to connect to WiFi at boot. Starting AP config mode so you can set SSID/password.")
    # start AP config - this will reboot after saving
    try:
        start_config_ap()
    except Exception as e:
        print("Failed to start AP config:", e)

while True:
    # Runtime: we DO NOT enter AP config mode by holding the button.
    # The physical button is reserved solely for short-press OLED mode switching
    # to avoid accidentally triggering AP/config flows. To re-enable holding
    # the button to enter AP mode, reintroduce the is_button_held() check here.

    now = time.time()
    payload = build_payload()

    # Mode switch by short button press (stable sampling method)
    try:
        now_ms = time.ticks_ms()
        
        # Check if enough time has passed since last press (debounce)
        try:
            time_since_last = time.ticks_diff(now_ms, last_press)
        except Exception:
            time_since_last = debounce_time + 1  # assume enough time passed
        
        if time_since_last > debounce_time:
            # Sample button multiple times to confirm stable press
            samples = []
            try:
                for _ in range(5):  # Take 5 samples over ~25ms
                    samples.append(button.value())
                    time.sleep(0.005)
                
                # Count how many samples match active level
                active_count = sum(1 for s in samples if s == BUTTON_ACTIVE_LEVEL)
                
                # If most samples (3+) show active level, register as press
                if active_count >= 3:
                    current_mode = (current_mode + 1) % len(modes)
                    last_press = now_ms
                    print('Button press detected (stable) -> mode:', current_mode, modes[current_mode])
                    print('Button samples:', samples, 'active_count:', active_count, 'BUTTON_ACTIVE_LEVEL:', BUTTON_ACTIVE_LEVEL)
            except Exception as e:
                print('Button sampling error:', e)
    except Exception as e:
        print('Button handling error:', e)

    # Update LEDs and display according to current mode
    try:
        # Prepare values for update_leds
        # For DHT modes, extract the matching sensor
        mode_name = modes[current_mode]
        if mode_name in payload.get("sensors", {}):
            vals = payload["sensors"][mode_name]
            t = vals.get("temp", 0)
            h = vals.get("hum", 0)
            display_oled(payload, mode_name)
            update_leds(temp=t, hum=h)
        else:
            # Door/Object mode
            obj = payload.get("sensors", {}).get("Door/Object", {})
            dist = float(obj.get("distance_cm", 300.0)) if obj else 300.0
            tcrt_val = int(obj.get("tcrt_value", 0)) if obj else 0
            # Use thresholds: ultrasonic < ULTRASONIC_THRESHOLD, tcrt >= TCRT_THRESHOLD => door open
            display_oled(payload, "Door/Object")
            update_leds(distance=dist, tcrt_value=tcrt_val)
    except Exception as e:
        print('Display/LED update error:', e)

    # Periodic send (avoid sending too often)
    if now - last_send >= SEND_INTERVAL:
        # ensure WiFi
        sta = network.WLAN(network.STA_IF)
        try:
            if not sta.isconnected():
                print("WiFi disconnected, trying to reconnect...")
                # mark disconnected
                try:
                    wifi_connected = False
                except Exception:
                    pass
                # attempt reconnect
                connected_now = connect_wifi(WIFI_SSID, WIFI_PASSWORD, timeout=10)
                if connected_now:
                    try:
                        wifi_connected = True
                    except Exception:
                        pass
            else:
                # WiFi currently connected
                try:
                    wifi_connected = True
                except Exception:
                    pass
        except Exception as e:
            print('Error checking WiFi status:', e)
        # First try to flush queue
        queued_sent = 0
        while True:
            qitem = pop_queue()
            if not qitem:
                break
            ok = send_payload(qitem)
            if not ok:
                print("Queued item send failed, requeue")
                push_queue(qitem)
                break
            queued_sent += 1
            time.sleep(0.2)
        # send current payload
        ok = send_payload(payload)
        if not ok:
            print("Push to queue (send failed)")
            push_queue(payload)
        else:
            print("Sent current payload OK")
        last_send = now

    # Poll for commands periodically and apply to relays
    if now - last_command_poll >= COMMAND_POLL_INTERVAL:
        last_command_poll = now
        try:
            # Build command fetch URL
            cmd_url = "http://{}:{}/api/commands/{}".format(SERVER_IP, SERVER_PORT, DEVICE_ID)
            print("Polling for commands:", cmd_url)
            if urequests is not None:
                try:
                    # Try passing timeout; fallback if not supported
                    try:
                        r = urequests.get(cmd_url, headers={"x-api-key": API_KEY}, timeout=10)
                    except TypeError:
                        r = urequests.get(cmd_url, headers={"x-api-key": API_KEY})
                    status = None
                    try:
                        status = r.status_code
                    except Exception:
                        try:
                            status = r.status
                        except Exception:
                            status = None
                    body = None
                    try:
                        body = r.json()
                    except Exception:
                        try:
                            body = r.text
                        except Exception:
                            body = None
                    try:
                        r.close()
                    except Exception:
                        pass

                    if isinstance(status, int) and 200 <= status < 300 and isinstance(body, dict):
                        commands = body.get('commands', {})
                        print('Received commands:', commands)
                        # Two-pass apply: numeric keys (legacy) first, then room-name keys to allow overrides
                        # 1) Apply numeric keys
                        for key, val in commands.items():
                            try:
                                bnum = int(key)
                            except Exception:
                                continue
                            if bnum in RELAYS:
                                pin = RELAYS[bnum]
                                if isinstance(val, str):
                                    cmd = val.lower() in ('1', 'on', 'true', 'high')
                                else:
                                    cmd = bool(val)
                                try:
                                    pin.value(1 if cmd else 0)
                                    print('Set relay for bulb', bnum, 'to', 'ON' if cmd else 'OFF')
                                    # update light_states for any room mapped to this numeric relay
                                    try:
                                        for rn, rn_b in ROOM_TO_RELAY.items():
                                            if rn_b == bnum:
                                                # ROOM_TO_RELAY keys are lower-case; match to proper room name key
                                                # find matching proper-case room name from dht_sensors
                                                for proper in dht_sensors.keys():
                                                    if proper.strip().lower() == rn:
                                                        light_states[proper] = 'on' if cmd else 'off'
                                        # Immediately report new state to server so DB reflects change with minimal delay
                                        try:
                                            new_payload = build_payload()
                                            if send_payload(new_payload):
                                                print('Sent immediate state update after applying numeric command')
                                            else:
                                                print('Immediate state update failed, queued')
                                                push_queue(new_payload)
                                        except Exception as e:
                                            print('Immediate state-report error:', e)
                                    except Exception:
                                        pass
                                except Exception as e:
                                    print('Failed to set relay', bnum, e)

                        # 2) Apply room-name keys in deterministic order (iterate ROOM_TO_RELAY)
                        cmd_map_lower = {}
                        for k, v in commands.items():
                            if isinstance(k, str):
                                cmd_map_lower[k.strip().lower()] = v

                        for rn, bnum in ROOM_TO_RELAY.items():
                            # rn is stored lower-case in ROOM_TO_RELAY
                            if rn not in cmd_map_lower:
                                continue
                            
                            val = cmd_map_lower[rn]
                            if bnum in RELAYS:
                                pin = RELAYS[bnum]
                                if isinstance(val, str):
                                    cmd = val.lower() in ('1', 'on', 'true', 'high')
                                else:
                                    cmd = bool(val)
                                try:
                                    pin.value(1 if cmd else 0)
                                    print('Set relay for room', rn, '(bulb', bnum, ') to', 'ON' if cmd else 'OFF')
                                    # store light state using proper-case room name if available
                                    try:
                                        for proper in dht_sensors.keys():
                                            if proper.strip().lower() == rn:
                                                light_states[proper] = 'on' if cmd else 'off'
                                                break
                                        # Immediately report new state to server so DB reflects change with minimal delay
                                        try:
                                            new_payload = build_payload()
                                            if send_payload(new_payload):
                                                print('Sent immediate state update after applying room-name command')
                                            else:
                                                print('Immediate state update failed, queued')
                                                push_queue(new_payload)
                                        except Exception as e:
                                            print('Immediate state-report error:', e)
                                    except Exception:
                                        pass
                                except Exception as e:
                                    print('Failed to set relay for room', rn, e)
                        # --- Handle FrontDoor servo command (room name 'FrontDoor') ---
                        try:
                            # cmd_map_lower collected earlier: keys are lower-case
                            if isinstance(cmd_map_lower, dict) and 'frontdoor' in cmd_map_lower:
                                val = cmd_map_lower['frontdoor']
                                if isinstance(val, str):
                                    cmdstr = val.strip().lower()
                                else:
                                    cmdstr = 'open' if bool(val) else 'close'

                                def _set_servo_pulse(pulse_us):
                                    global servo_current_pulse, servo_pwm
                                    if servo_pwm is None:
                                        print('Servo PWM not initialized; cannot move servo')
                                        return False
                                    try:
                                        # prefer duty_u16
                                        duty = int(pulse_us * 65535 // 20000)
                                        servo_pwm.duty_u16(duty)
                                    except Exception:
                                        try:
                                            duty = int(pulse_us * 1023 // 20000)
                                            servo_pwm.duty(duty)
                                        except Exception as ex:
                                            print('Failed to set servo duty:', ex)
                                            return False
                                    servo_current_pulse = pulse_us
                                    return True

                                def _stop_servo():
                                    global servo_running, servo_start_time, servo_target_time, servo_pwm, servo_current_pulse
                                    try:
                                        if _set_servo_pulse(SERVO_STOP_US):
                                            print('Servo stopped at neutral position (pulse={})'.format(SERVO_STOP_US))
                                            servo_running = False
                                            servo_start_time = None
                                            servo_target_time = None
                                            return True
                                        else:
                                            print('Failed to set servo stop pulse')
                                            return False
                                    except Exception as e:
                                        print('Error stopping servo:', e)
                                        servo_running = False
                                        return False

                                def _start_servo_rotation(direction, duration=None):
                                    global servo_running, servo_start_time, servo_target_time, servo_pwm
                                    if servo_pwm is None:
                                        print('Servo PWM not available')
                                        return False
                                    
                                    # Use specified duration or default rotation time
                                    run_time = duration if duration else SERVO_ROTATION_TIME
                                    # Safety limit: never run longer than max time
                                    run_time = min(run_time, SERVO_MAX_RUN_TIME)
                                    
                                    pulse = SERVO_FORWARD_US if direction == 'open' else SERVO_REVERSE_US
                                    print('Setting servo pulse to {} for {} rotation'.format(pulse, direction))
                                    if _set_servo_pulse(pulse):
                                        servo_running = True
                                        servo_start_time = time.time()
                                        servo_target_time = servo_start_time + run_time
                                        print('Servo started rotating {} for {:.1f}s (360° rotation) - will stop at {}'.format(direction, run_time, servo_target_time))
                                        return True
                                    else:
                                        print('Failed to set servo rotation pulse')
                                        return False

                                if cmdstr in ('open', '1', 'on', 'true', 'high'):
                                    if not servo_running and last_servo_state != 'open':
                                        print('FrontDoor: starting 360° OPEN rotation')
                                        ok = _start_servo_rotation('open')
                                        if ok:
                                            last_servo_state = 'open'
                                    elif servo_running:
                                        print('FrontDoor: servo already running, ignoring command')
                                elif cmdstr in ('close', '0', 'off', 'false', 'low'):
                                    if not servo_running and last_servo_state != 'close':
                                        print('FrontDoor: starting 360° CLOSE rotation')
                                        ok = _start_servo_rotation('close')
                                        if ok:
                                            last_servo_state = 'close'
                                    elif servo_running:
                                        print('FrontDoor: servo already running, ignoring command')
                                elif cmdstr in ('stop', 'halt', 'emergency'):
                                    print('FrontDoor: EMERGENCY STOP requested')
                                    # Force immediate stop regardless of current state
                                    def _emergency_stop():
                                        global servo_running, servo_start_time, servo_target_time, servo_pwm, servo_current_pulse, last_servo_state
                                        try:
                                            if servo_pwm is not None:
                                                # Set to neutral position immediately
                                                duty = int(SERVO_STOP_US * 65535 // 20000)
                                                servo_pwm.duty_u16(duty)
                                                servo_current_pulse = SERVO_STOP_US
                                                print('EMERGENCY STOP: Servo set to neutral ({}us)'.format(SERVO_STOP_US))
                                            # Clear all state immediately
                                            servo_running = False
                                            servo_start_time = None
                                            servo_target_time = None
                                            last_servo_state = None
                                            print('EMERGENCY STOP: All servo state cleared - ready for next command')
                                        except Exception as e:
                                            print('EMERGENCY STOP error:', e)
                                            # Force state reset even if PWM fails
                                            servo_running = False
                                            servo_start_time = None
                                            servo_target_time = None
                                            last_servo_state = None
                                    _emergency_stop()
                        except Exception as e:
                            print('FrontDoor servo command handling error:', e)
                    else:
                        print('Command poll failed, status:', status, 'body:', body)
                except Exception as e:
                    print('Error during command poll:', e)
            else:
                print('urequests not available; cannot poll commands')
        except Exception as e:
            print('Command poll outer error:', e)

    # Check if servo should auto-stop (360-degree rotation complete)
    try:
        if servo_running:
            current_time = time.time()
            if servo_target_time is not None:
                time_remaining = servo_target_time - current_time
                if current_time >= servo_target_time:
                    print('Servo 360° rotation complete - auto-stopping (current={:.2f}, target={:.2f})'.format(current_time, servo_target_time))
                    # Define _stop_servo here if not already defined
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
                            last_servo_state = None
                            print('Auto-stop: Servo state reset - ready for next command')
                        except Exception as e:
                            print('Auto-stop error:', e)
                            servo_running = False
                            last_servo_state = None
                    _stop_servo_immediate()
                else:
                    # Debug: show time remaining
                    if int(current_time) % 5 == 0:  # Print every 5 seconds
                        print('Servo running - {:.1f}s remaining'.format(time_remaining))
            elif servo_start_time and (current_time - servo_start_time) > SERVO_MAX_RUN_TIME:
                print('Servo max run time exceeded - emergency stop')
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
                        last_servo_state = None
                        print('Emergency servo stop executed - state reset')
                    except Exception as e:
                        print('Emergency stop error:', e)
                        servo_running = False
                        last_servo_state = None
                _stop_servo_emergency()
    except Exception as e:
        print('Servo auto-stop check error:', e)
        # Force stop on any error
        try:
            servo_running = False
            last_servo_state = None  # Reset state เมื่อเกิด error
            if servo_pwm is not None:
                duty = int(SERVO_STOP_US * 65535 // 20000)
                servo_pwm.duty_u16(duty)
        except Exception:
            pass

    # light sleep-ish loop to reduce busy-wait.
    # Use shorter sleep steps for quicker command responsiveness (trades CPU/network for latency).
    for _ in range(5):
        time.sleep(0.05)
