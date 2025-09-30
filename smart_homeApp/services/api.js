// API service for fetching sensor data from backend
// The backend in this workspace listens on port 5000 by default (see smart-home-backend/server.js).
// Many development setups require different hostnames depending on where the app runs:
// - Android emulator (Android Studio): `http://10.0.2.2:5000`
// - Genymotion: `http://10.0.3.2:5000`
// - Physical device: use your PC's LAN IP, e.g. `http://192.168.1.198:5000` (ensure device on same Wi‑Fi)
// - Local web/desktop: `http://localhost:5000`

// Candidate hosts to try (in order). Replace or reorder as needed for your environment.
const CANDIDATE_HOSTS = [
	'http://192.168.1.198:5000', // prefer LAN IP for physical device
	'http://10.0.2.2:5000', // Android emulator (Android Studio)
	'http://10.0.3.2:5000', // Genymotion
	'http://localhost:5000',
];

import AsyncStorage from '@react-native-async-storage/async-storage';

// Default API key in the backend code is 'my-secret-key' (unless you override via env). Set to match backend.
const DEFAULT_API_KEY = 'my-secret-key'; // <-- replace with the x-api-key provided by your backend

// Per-attempt timeout (ms) — increased for better network stability
const ATTEMPT_TIMEOUT = 5000; // Increased to 5 seconds for more reliable connections

async function fetchWithTimeout(url, opts = {}, timeout = ATTEMPT_TIMEOUT) {
	const controller = new AbortController();
	const id = setTimeout(() => controller.abort(), timeout);
	try {
		const response = await fetch(url, { ...opts, signal: controller.signal });
		return response;
	} finally {
		clearTimeout(id);
	}
}

async function fetchSensorData() {
	// Prefer stored API key from AsyncStorage so Settings can override
	const storedKey = await AsyncStorage.getItem('api_key');
	const headers = { Accept: 'application/json', 'x-api-key': storedKey || DEFAULT_API_KEY };

	// Try candidate hosts sequentially until one responds
	let lastError = null;
	for (const host of CANDIDATE_HOSTS) {
		const url = `${host}/api/sensor/latest`;
		try {
				console.log(`Trying backend: ${url}`);
			const resp = await fetchWithTimeout(url, { headers, cache: 'no-store' });
			if (!resp) throw new Error('No response');
			if (!resp.ok) {
				const txt = await resp.text().catch(() => '');
					throw new Error(`API ${url} returned ${resp.status} ${resp.statusText} ${txt}`);
			}
					let json = await resp.json();
					console.log(`Successful backend: ${url}`);

					// The backend's GET /api/sensor/latest returns an array of sensor documents.
					// Transform it into the frontend's expected shape:
					// { device_id: 'esp32-01', ts: <latest ts>, sensors: { RoomName: { temp, hum, distance_cm, tcrt_value, door_open } } }
					if (Array.isArray(json)) {
						const sensors = {};
						let latestTs = null;
						for (const entry of json) {
							const room = entry.room || 'Unknown';
							sensors[room] = {};
							if (typeof entry.temp === 'number') sensors[room].temp = entry.temp;
							if (typeof entry.hum === 'number') sensors[room].hum = entry.hum;
							if (typeof entry.tcrt_value === 'number') sensors[room].tcrt_value = entry.tcrt_value;
							if (typeof entry.ultrasonic_cm === 'number') sensors[room].distance_cm = entry.ultrasonic_cm;
							// convert door_status (string 'Open'/'Close') to boolean door_open if available
							if (entry.door_status) {
								sensors[room].door_open = String(entry.door_status).toLowerCase() === 'open';
							}
							// track latest timestamp
							if (entry.timestamp) {
								const t = new Date(entry.timestamp);
								if (!latestTs || t > new Date(latestTs)) latestTs = t.toISOString();
							}
						}

						// Build a synthetic device_id (backend does not store device_id in each doc)
						const result = {
							device_id: 'esp32-01',
							ts: latestTs || new Date().toISOString(),
							sensors,
						};

						return result;
					}

					// If the backend returns the frontend-shaped object already, return as-is
					return json;
		} catch (err) {
				console.warn(`Backend ${url} failed: ${err && err.message ? err.message : err}`);
			// keep last error and try next host
			lastError = err;
			// small delay between tries to avoid tight loops (shorter to speed fallback)
			await new Promise((r) => setTimeout(r, 80));
		}
	}

	// If we exhaust all candidates, throw last error for debugging
	throw new Error(`All candidate hosts failed. Last error: ${lastError && lastError.message ? lastError.message : lastError}`);
}

async function postDoor(payload = { action: 'toggle' }) {
	// Try the same candidate hosts to POST
	const storedKey = await AsyncStorage.getItem('api_key');
	const headers = { Accept: 'application/json', 'Content-Type': 'application/json', 'x-api-key': storedKey || DEFAULT_API_KEY };

	let lastError = null;
	for (const host of CANDIDATE_HOSTS) {
		const url = `${host}/api/sensor/door`;
		try {
			const resp = await fetchWithTimeout(url, { method: 'POST', headers, body: JSON.stringify(payload) }, 4000);
			if (!resp.ok) {
				const txt = await resp.text().catch(() => '');
				throw new Error(`API ${url} returned ${resp.status} ${resp.statusText} ${txt}`);
			}
			return await resp.json();
		} catch (err) {
			lastError = err;
			await new Promise((r) => setTimeout(r, 150));
		}
	}

	throw new Error(`All candidate hosts failed (postDoor). Last error: ${lastError && lastError.message ? lastError.message : lastError}`);
}

export { fetchSensorData, postDoor };

async function fetchHostTime() {
	// Try candidate hosts' /health endpoint to get host time
	const storedKey = await AsyncStorage.getItem('api_key');
	const headers = { Accept: 'application/json', 'x-api-key': storedKey || DEFAULT_API_KEY };

	let lastError = null;
	for (const host of CANDIDATE_HOSTS) {
		const url = `${host}/health`;
		try {
			const resp = await fetchWithTimeout(url, { headers }, 2000);
			if (!resp.ok) {
				const txt = await resp.text().catch(() => '');
				throw new Error(`API ${url} returned ${resp.status} ${resp.statusText} ${txt}`);
			}
			const json = await resp.json();
			// backend health may include a `time` field with ISO timestamp
			if (json && json.time) return json.time;
			// fallback: return server Date header if present
			const dateHeader = resp.headers.get('date');
			if (dateHeader) return new Date(dateHeader).toISOString();
			// if nothing, return current client time
			return new Date().toISOString();
		} catch (err) {
			lastError = err;
			await new Promise((r) => setTimeout(r, 150));
		}
	}

	throw new Error(`All candidate hosts failed (fetchHostTime). Last error: ${lastError && lastError.message ? lastError.message : lastError}`);
}

export { fetchHostTime };

// Return raw sensor documents array from backend (useful for history/timeline views)
async function fetchSensorEntries() {
	const storedKey = await AsyncStorage.getItem('api_key');
	const headers = { Accept: 'application/json', 'x-api-key': storedKey || DEFAULT_API_KEY };
	let lastError = null;
	for (const host of CANDIDATE_HOSTS) {
		const url = `${host}/api/sensor/latest`;
		try {
			const resp = await fetchWithTimeout(url, { headers, cache: 'no-store' }, 3000);
			if (!resp.ok) throw new Error(`API ${url} returned ${resp.status}`);
			const json = await resp.json();
			// Backend returns an array of sensor documents; preserve as-is
			return json;
		} catch (err) {
			lastError = err;
			await new Promise((r) => setTimeout(r, 100));
		}
	}
	throw new Error(`All candidate hosts failed (fetchSensorEntries). Last error: ${lastError && lastError.message ? lastError.message : lastError}`);
}

export { fetchSensorEntries };

// Commands API: device polling and mobile app updates
async function getCommands(deviceId) {
	const storedKey = await AsyncStorage.getItem('api_key');
	const headers = { Accept: 'application/json', 'x-api-key': storedKey || DEFAULT_API_KEY };
	let lastError = null;
	for (const host of CANDIDATE_HOSTS) {
		const url = `${host}/api/commands/${encodeURIComponent(deviceId)}`;
		try {
			const resp = await fetchWithTimeout(url, { headers }, 3000);
			if (!resp.ok) {
				const txt = await resp.text().catch(() => '');
				throw new Error(`API ${url} returned ${resp.status} ${resp.statusText} ${txt}`);
			}
						const json = await resp.json();
						// Normalize commands shape so callers receive { device_id, commands }
						// where commands is a map: { roomName: 'on'|'off' }
						try {
							if (json && json.commands) {
								const raw = json.commands;
								let commandsMap = {};

								// Case A: commands is an object with a single state field (minimal shape)
								// { room: 'Bedroom', device_id: 'esp32-01', commands: { state: 'on', timestamp: '...' } }
								if (raw && typeof raw === 'object' && !Array.isArray(raw) && typeof raw.state === 'string') {
									const roomName = json.room || json.roomName || '';
									if (roomName) commandsMap[roomName] = String(raw.state);
									else commandsMap = { 'default': String(raw.state) };

								// Case B: commands is an array (not expected but handle defensively)
								} else if (Array.isArray(raw)) {
									// try to map array entries that have room/state
									for (const item of raw) {
										if (item && typeof item === 'object') {
											const rn = item.room || item.roomName || '';
											if (rn && typeof item.state !== 'undefined') commandsMap[rn] = String(item.state);
										}
									}

								// Case C: commands is already an object mapping room->value OR mapping room-> {state, timestamp}
								} else if (raw && typeof raw === 'object') {
									for (const k of Object.keys(raw)) {
										const v = raw[k];
										if (v && typeof v === 'object' && typeof v.state !== 'undefined') {
											commandsMap[k] = String(v.state);
										} else {
											commandsMap[k] = v;
										}
									}

								} else {
									// Unknown shape: leave as-is under a default key
									commandsMap = { default: raw };
								}

								return { ...json, commands: commandsMap };
							}
						} catch (e) {
							// If normalization fails, return raw json
							console.warn('Failed to normalize commands response:', e && e.message ? e.message : e);
							return json;
						}

						return json; // fallback
		} catch (err) {
			lastError = err;
			await new Promise((r) => setTimeout(r, 150));
		}
	}
	throw new Error(`All candidate hosts failed (getCommands). Last error: ${lastError && lastError.message ? lastError.message : lastError}`);
}

async function postCommands(deviceId, commands) {
	const storedKey = await AsyncStorage.getItem('api_key');
	const headers = { Accept: 'application/json', 'Content-Type': 'application/json', 'x-api-key': storedKey || DEFAULT_API_KEY };
	let lastError = null;
	for (const host of CANDIDATE_HOSTS) {
		const url = `${host}/api/commands`;
		try {
			const resp = await fetchWithTimeout(url, { method: 'POST', headers, body: JSON.stringify({ device_id: deviceId, commands }) }, 4000);
			if (!resp.ok) {
				const txt = await resp.text().catch(() => '');
				throw new Error(`API ${url} returned ${resp.status} ${resp.statusText} ${txt}`);
			}
			return await resp.json();
		} catch (err) {
			lastError = err;
			await new Promise((r) => setTimeout(r, 150));
		}
	}
	throw new Error(`All candidate hosts failed (postCommands). Last error: ${lastError && lastError.message ? lastError.message : lastError}`);
}

export { getCommands, postCommands };

// Post a single command for a room (mobile app -> server) - ULTRA FAST VERSION
async function postCommandForRoom(deviceId, room, command) {
	const storedKey = await AsyncStorage.getItem('api_key');
	const headers = { Accept: 'application/json', 'Content-Type': 'application/json', 'x-api-key': storedKey || DEFAULT_API_KEY };
	
	// Race all hosts simultaneously for maximum speed
	const promises = CANDIDATE_HOSTS.map(async (host) => {
		const url = `${host}/api/commands`;
		console.log(`postCommandForRoom: racing host ${host}`);
		try {
			const resp = await fetchWithTimeout(url, { method: 'POST', headers, body: JSON.stringify({ device_id: deviceId, room, command }) }, ATTEMPT_TIMEOUT);
			if (!resp.ok) {
				const txt = await resp.text().catch(() => '');
				throw new Error(`API ${url} returned ${resp.status} ${resp.statusText} ${txt}`);
			}
			const json = await resp.json().catch(() => null);
			console.log(`postCommandForRoom: SUCCESS from ${host}`, json);
			return json;
		} catch (err) {
			console.warn(`postCommandForRoom: host ${host} failed:`, err && (err.message || err));
			throw err;
		}
	});
	
	// Return the first successful response
	try {
		return await Promise.any(promises);
	} catch (aggregateError) {
		console.error('All hosts failed in parallel:', aggregateError);
		throw new Error(`All candidate hosts failed (postCommandForRoom). Aggregate error: ${aggregateError.message || aggregateError}`);
	}
}

export { postCommandForRoom };

// Schedule helpers
async function getSchedulesForDevice(deviceId) {
	const storedKey = await AsyncStorage.getItem('api_key');
	const headers = { Accept: 'application/json', 'x-api-key': storedKey || DEFAULT_API_KEY };
	let lastError = null;
	for (const host of CANDIDATE_HOSTS) {
		const url = `${host}/api/schedules/${encodeURIComponent(deviceId)}`;
		try {
			const resp = await fetchWithTimeout(url, { headers }, 3000);
			if (!resp.ok) {
				const txt = await resp.text().catch(() => '');
				throw new Error(`API ${url} returned ${resp.status} ${resp.statusText} ${txt}`);
			}
			return await resp.json();
		} catch (err) {
			lastError = err;
			await new Promise((r) => setTimeout(r, 150));
		}
	}
	throw new Error(`All candidate hosts failed (getSchedulesForDevice). Last error: ${lastError && lastError.message ? lastError.message : lastError}`);
}

async function createSchedule(body) {
	const storedKey = await AsyncStorage.getItem('api_key');
	const headers = { Accept: 'application/json', 'Content-Type': 'application/json', 'x-api-key': storedKey || DEFAULT_API_KEY };
	let lastError = null;
	for (const host of CANDIDATE_HOSTS) {
		const url = `${host}/api/schedules`;
		try {
			const resp = await fetchWithTimeout(url, { method: 'POST', headers, body: JSON.stringify(body) }, 4000);
			if (!resp.ok) {
				const txt = await resp.text().catch(() => '');
				throw new Error(`API ${url} returned ${resp.status} ${resp.statusText} ${txt}`);
			}
			return await resp.json();
		} catch (err) {
			lastError = err;
			await new Promise((r) => setTimeout(r, 150));
		}
	}
	throw new Error(`All candidate hosts failed (createSchedule). Last error: ${lastError && lastError.message ? lastError.message : lastError}`);
}

async function deleteSchedule(id) {
	const storedKey = await AsyncStorage.getItem('api_key');
	const headers = { Accept: 'application/json', 'x-api-key': storedKey || DEFAULT_API_KEY };
	let lastError = null;
	for (const host of CANDIDATE_HOSTS) {
		const url = `${host}/api/schedules/${encodeURIComponent(id)}`;
		try {
			const resp = await fetchWithTimeout(url, { method: 'DELETE', headers }, 3000);
			if (!resp.ok) {
				const txt = await resp.text().catch(() => '');
				throw new Error(`API ${url} returned ${resp.status} ${resp.statusText} ${txt}`);
			}
			return await resp.json();
		} catch (err) {
			lastError = err;
			await new Promise((r) => setTimeout(r, 150));
		}
	}
	throw new Error(`All candidate hosts failed (deleteSchedule). Last error: ${lastError && lastError.message ? lastError.message : lastError}`);
}

export { getSchedulesForDevice, createSchedule, deleteSchedule };
