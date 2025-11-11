/**
 * ESP32 Simulator - Generates realistic Geiger counter data
 * Run this instead of actual ESP32 hardware for testing
 */

const http = require('http');

// Configuration
const SERVER_URL = process.env.SERVER_URL || 'http://localhost:3000';
const API_ENDPOINT = `${SERVER_URL}/api/radiation`;
const SEND_INTERVAL = 5000; // 5 seconds
const NUM_DEVICES = 3; // Simulate 3 devices

// Device configurations
const devices = [
    {
        deviceId: 'ESP32_001',
        name: 'Lab A - Room 101',
        location: 'Building A - Room 101',
        baseCPM: 20, // Normal background: ~20 CPM
        conversionFactor: 0.0057, // SBM-20 tube
        variation: 5 // ±5 CPM variation
    },
    {
        deviceId: 'ESP32_002',
        name: 'Lab B - Room 205',
        location: 'Building B - Room 205',
        baseCPM: 25,
        conversionFactor: 0.0057,
        variation: 5
    },
    {
        deviceId: 'ESP32_003',
        name: 'Storage - Basement',
        location: 'Building A - Basement',
        baseCPM: 30, // Slightly higher (basement)
        conversionFactor: 0.0057,
        variation: 8
    }
];

// Simulate occasional spikes (radiation events)
let spikeActive = false;
let spikeDevice = null;
let spikeEndTime = 0;

/**
 * Generate realistic CPM value
 */
function generateCPM(device, time) {
    let cpm = device.baseCPM;
    
    // Add random variation
    cpm += (Math.random() - 0.5) * device.variation * 2;
    
    // Simulate occasional radiation spike (1% chance every minute)
    if (!spikeActive && Math.random() < 0.01) {
        spikeActive = true;
        spikeDevice = device.deviceId;
        spikeEndTime = time + 30000; // 30 second spike
        console.log(`⚠️  SPIKE DETECTED: ${device.deviceId}`);
    }
    
    // Apply spike if active for this device
    if (spikeActive && spikeDevice === device.deviceId) {
        // Spike: 5-10x normal reading (dangerous level)
        cpm *= (5 + Math.random() * 5);
        
        if (time >= spikeEndTime) {
            spikeActive = false;
            spikeDevice = null;
            console.log(`✅ Spike ended for ${device.deviceId}`);
        }
    }
    
    // Ensure CPM is never negative
    return Math.max(0, Math.round(cpm * 10) / 10);
}

/**
 * Convert CPM to μSv/h
 */
function cpmToMicroSievert(cpm, conversionFactor) {
    return cpm * conversionFactor;
}

/**
 * Send data to server
 */
function sendData(device) {
    const timestamp = Math.floor(Date.now() / 1000); // Unix timestamp
    const cpm = generateCPM(device, Date.now());
    const dosage = cpmToMicroSievert(cpm, device.conversionFactor);
    
    // Simulate battery level (decreases slowly)
    const batteryLevel = Math.max(20, 100 - Math.floor(Date.now() / 100000)); // Decreases over time
    
    // Simulate signal strength
    const signalStrength = -50 - Math.floor(Math.random() * 30); // -50 to -80 dBm
    
    const data = {
        device_id: device.deviceId,
        cpm: cpm,
        dosage: dosage,
        timestamp: timestamp,
        location: device.location,
        battery: batteryLevel,
        signal_strength: signalStrength
    };
    
    const postData = JSON.stringify(data);
    
    const url = new URL(API_ENDPOINT);
    const options = {
        hostname: url.hostname,
        port: url.port || 3000,
        path: url.pathname,
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(postData)
        }
    };
    
    const req = http.request(options, (res) => {
        let responseData = '';
        
        res.on('data', (chunk) => {
            responseData += chunk;
        });
        
        res.on('end', () => {
            if (res.statusCode === 200) {
                const response = JSON.parse(responseData);
                const alertLevel = response.alertLevel || 'safe';
                const emoji = alertLevel === 'danger' ? '🔴' : alertLevel === 'warning' ? '🟡' : '🟢';
                console.log(`${emoji} ${device.deviceId}: ${dosage.toFixed(3)} μSv/h (${cpm.toFixed(1)} CPM) - ${alertLevel}`);
            } else {
                console.error(`❌ Error ${res.statusCode} for ${device.deviceId}`);
            }
        });
    });
    
    req.on('error', (error) => {
        console.error(`❌ Request error for ${device.deviceId}:`, error.message);
    });
    
    req.write(postData);
    req.end();
}

/**
 * Register devices on startup
 */
async function registerDevices() {
    console.log('📱 Registering devices...');
    
    for (const device of devices) {
        const data = {
            device_id: device.deviceId,
            name: device.name,
            location: {
                name: device.location
            },
            calibration: {
                conversionFactor: device.conversionFactor,
                tubeType: 'SBM-20'
            }
        };
        
        const postData = JSON.stringify(data);
        const url = new URL(`${SERVER_URL}/api/devices/register`);
        
        const options = {
            hostname: url.hostname,
            port: url.port || 3000,
            path: url.pathname,
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(postData)
            }
        };
        
        const req = http.request(options, (res) => {
            res.on('end', () => {
                if (res.statusCode === 200) {
                    console.log(`✅ Registered: ${device.deviceId} - ${device.name}`);
                }
            });
        });
        
        req.on('error', (error) => {
            console.error(`❌ Registration error for ${device.deviceId}:`, error.message);
        });
        
        req.write(postData);
        req.end();
        
        // Small delay between registrations
        await new Promise(resolve => setTimeout(resolve, 500));
    }
}

/**
 * Main simulation loop
 */
async function startSimulation() {
    console.log('🚀 Starting ESP32 Simulator...');
    console.log(`📡 Server: ${SERVER_URL}`);
    console.log(`⏱️  Interval: ${SEND_INTERVAL}ms`);
    console.log(`📱 Devices: ${NUM_DEVICES}`);
    console.log('');
    
    // Register all devices first
    await registerDevices();
    
    console.log('');
    console.log('📊 Sending data every 5 seconds...');
    console.log('Press Ctrl+C to stop\n');
    
    // Send data for each device
    devices.forEach(device => {
        // Send immediately
        sendData(device);
        
        // Then send at intervals
        setInterval(() => {
            sendData(device);
        }, SEND_INTERVAL);
    });
}

// Handle graceful shutdown
process.on('SIGINT', () => {
    console.log('\n\n🛑 Stopping simulator...');
    process.exit(0);
});

// Start simulation
startSimulation().catch(error => {
    console.error('❌ Simulation error:', error);
    process.exit(1);
});
