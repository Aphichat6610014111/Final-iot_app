import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';

const SensorCard = ({ name, sensor = {}, tempThreshold = 35, humThreshold = 80 }) => {
  // Decide display mode:
  // - For typical rooms (Living Room, Kitchen, Bedroom) show temp & hum
  // - For Door/Object show ultrasonic (distance_cm) and tcrt_value only
  const roomsWithTempHum = ['Living Room', 'Kitchen', 'Bedroom'];
  const isTempHum = roomsWithTempHum.includes(name);
  // Only consider Door/Object as the door sensor — do not infer from presence of fields
  const isDoor = name === 'Door/Object';

  // Alert computations
  const tempAlert = typeof sensor.temp === 'number' && sensor.temp > tempThreshold;
  const humAlert = typeof sensor.hum === 'number' && sensor.hum > humThreshold;
  const doorOpen = sensor.door_open === true || (sensor.door_status && String(sensor.door_status).toLowerCase() === 'open');

  // Blinking animation for critical temperature
  const blink = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    let anim = null;
    if (tempAlert) {
      anim = Animated.loop(
        Animated.sequence([
          Animated.timing(blink, { toValue: 0.3, duration: 600, useNativeDriver: true }),
          Animated.timing(blink, { toValue: 1, duration: 600, useNativeDriver: true }),
        ])
      );
      anim.start();
    } else {
      blink.setValue(1);
    }
    return () => {
      if (anim && anim.stop) anim.stop();
    };
  }, [tempAlert, blink]);

  return (
    <Animated.View style={[styles.card, (tempAlert || humAlert || doorOpen) ? styles.cardAlert : null, { opacity: blink }]}>
      <Text style={styles.name}>{name}</Text>

      {isTempHum && (
        <View style={styles.row}>
          <View style={styles.col}>
            <Text style={styles.label}>Temp</Text>
            <Text style={[styles.value, (typeof sensor.temp === 'number' && sensor.temp > tempThreshold) ? styles.alert : null]}>{sensor.temp ?? '-'} °C {typeof sensor.temp === 'number' && sensor.temp > tempThreshold ? '🔥' : ''}</Text>
          </View>
          <View style={styles.col}>
            <Text style={styles.label}>Humidity</Text>
            <Text style={[styles.value, (typeof sensor.hum === 'number' && sensor.hum > humThreshold) ? styles.alert : null]}>{sensor.hum ?? '-'} % {typeof sensor.hum === 'number' && sensor.hum > humThreshold ? '⚠️' : ''}</Text>
          </View>
        </View>
      )}

      {isDoor && (
        <View style={styles.rowColumn}>
          <View style={styles.colFull}>
            <Text style={styles.label}>Ultrasonic</Text>
            <Text style={styles.value}>{sensor.distance_cm ?? '-'} cm</Text>
          </View>
          <View style={styles.colFull}>
            <Text style={styles.label}>TCRT</Text>
            <Text style={styles.value}>{sensor.tcrt_value ?? '-'}</Text>
          </View>
          <View style={styles.colFull}>
            <Text style={styles.label}>Door</Text>
            {typeof sensor.door_open === 'boolean' || sensor.door_status ? (
              <Text style={[styles.value, (sensor.door_open === true || String(sensor.door_status).toLowerCase() === 'open') ? styles.openAlert : styles.closed]}>
                {(typeof sensor.door_open === 'boolean') ? (sensor.door_open ? 'Open' : 'Closed') : (sensor.door_status ?? '-')}
                {(sensor.door_open === true || String(sensor.door_status).toLowerCase() === 'open') ? ' 🚨' : ''}
              </Text>
            ) : (
              <Text style={styles.value}>-</Text>
            )}
          </View>
        </View>
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'white',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  name: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  rowColumn: {
    flexDirection: 'column',
    justifyContent: 'flex-start',
  },
  col: {
    flex: 1,
  },
  colFull: {
    flex: 1,
    marginBottom: 6,
  },
  label: {
    fontSize: 12,
    color: '#666',
  },
  value: {
    fontSize: 14,
    color: '#111',
    fontWeight: '500',
  },
  alert: {
    color: '#b04a00',
    fontWeight: '700',
  },
  openAlert: {
    color: '#0a8a00',
    fontWeight: '700',
  },
  open: {
    color: '#0a8a00',
  },
  closed: {
    color: '#b00020',
  },
});

export default SensorCard;
