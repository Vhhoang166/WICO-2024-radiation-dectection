require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const path = require('path');

// Import models and services
const Device = require('./models/Device');
const Reading = require('./models/Reading');
const alertService = require('./services/alertService');

const app = express();

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, '../frontend'))); // Serve frontend

// MongoDB connection
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/radiation-monitor';

mongoose.connect(MONGODB_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true
}).then(() => {
    console.log('✅ MongoDB connected:', MONGODB_URI.replace(/\/\/.*@/, '//***@'));
    
    // Initialize alert service
    alertService.initializeEmail();
    
    // Check for offline devices every 5 minutes
    setInterval(async () => {
        try {
            const offlineDevices = await Device.findOfflineDevices();
            if (offlineDevices.length > 0) {
                await Device.updateMany(
                    { _id: { $in: offlineDevices.map(d => d._id) } },
                    { $set: { status: 'offline' } }
                );
                console.log(`⚠️ Marked ${offlineDevices.length} device(s) as offline`);
            }
        } catch (error) {
            console.error('Error checking offline devices:', error);
        }
    }, 5 * 60 * 1000);
    
}).catch(err => {
    console.error('❌ MongoDB connection error:', err.message);
    console.error('⚠️ Server will continue but data will not be persisted');
});

// ==================== API ENDPOINTS ====================

// Health check
app.get('/api/health', (req, res) => {
    res.json({ 
        status: 'ok',
        database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
        timestamp: new Date().toISOString()
    });
});

// ==================== DEVICE MANAGEMENT ====================

// Register new device
app.post('/api/devices/register', async (req, res) => {
    try {
        const { device_id, name, location, calibration } = req.body;
        
        if (!device_id) {
            return res.status(400).json({ error: 'device_id is required' });
        }
        
        // Check if device already exists
        let device = await Device.findOne({ deviceId: device_id });
        
        if (device) {
            // Update existing device
            if (name) device.name = name;
            if (location) {
                device.location.name = location.name || location;
                if (location.lat !== undefined) device.location.lat = location.lat;
                if (location.lng !== undefined) device.location.lng = location.lng;
            }
            if (calibration) {
                if (calibration.conversionFactor) device.calibration.conversionFactor = calibration.conversionFactor;
                if (calibration.tubeType) device.calibration.tubeType = calibration.tubeType;
            }
            await device.save();
            return res.json({ 
                success: true, 
                message: 'Device updated',
                device: device
            });
        } else {
            // Create new device
            device = await Device.create({
                deviceId: device_id,
                name: name || device_id,
                location: {
                    name: location?.name || location || 'Unknown Location'
                },
                calibration: calibration || {}
            });
            return res.json({ 
                success: true, 
                message: 'Device registered',
                device: device
            });
        }
    } catch (error) {
        console.error('Error registering device:', error);
        res.status(500).json({ error: 'Server error', details: error.message });
    }
});

// Get all devices
app.get('/api/devices', async (req, res) => {
    try {
        const devices = await Device.find().sort({ name: 1 });
        res.json(devices);
    } catch (error) {
        console.error('Error fetching devices:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get device by ID
app.get('/api/devices/:id', async (req, res) => {
    try {
        const device = await Device.findOne({ deviceId: req.params.id });
        if (!device) {
            return res.status(404).json({ error: 'Device not found' });
        }
        res.json(device);
    } catch (error) {
        console.error('Error fetching device:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get device readings
app.get('/api/devices/:id/readings', async (req, res) => {
    try {
        const device = await Device.findOne({ deviceId: req.params.id });
        if (!device) {
            return res.status(404).json({ error: 'Device not found' });
        }
        
        const hours = parseInt(req.query.hours) || 24;
        const startDate = new Date(Date.now() - hours * 60 * 60 * 1000);
        
        const readings = await Reading.find({
            deviceId: device._id,
            timestamp: { $gte: startDate }
        })
        .sort({ timestamp: -1 })
        .limit(parseInt(req.query.limit) || 1000);
        
        res.json(readings);
    } catch (error) {
        console.error('Error fetching readings:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// ==================== RADIATION DATA ====================

// Receive data from ESP32
app.post('/api/radiation', async (req, res) => {
    try {
        const { 
            device_id, 
            cpm, 
            dosage, 
            timestamp, 
            location, 
            battery, 
            signal_strength 
        } = req.body;
        
        // Validate required fields
        if (!device_id) {
            return res.status(400).json({ error: 'device_id is required' });
        }
        if (cpm === undefined || dosage === undefined) {
            return res.status(400).json({ error: 'cpm and dosage are required' });
        }
        
        // Find or create device
        let device = await Device.findOne({ deviceId: device_id });
        if (!device) {
            // Auto-register device
            device = await Device.create({
                deviceId: device_id,
                name: device_id,
                location: { name: location || 'Unknown Location' },
                status: 'online',
                lastSeen: new Date()
            });
            console.log(`📱 Auto-registered new device: ${device_id}`);
        } else {
            // Update device status
            await device.updateStatus(true, battery, signal_strength);
        }
        
        // Determine alert level
        const alertLevel = alertService.getAlertLevel(dosage);
        
        // Create timestamp (convert Unix timestamp if provided)
        const readingTimestamp = timestamp 
            ? (timestamp < 10000000000 ? new Date(timestamp * 1000) : new Date(timestamp))
            : new Date();
        
        // Save reading to database
        const reading = await Reading.create({
            deviceId: device._id,
            cpm: parseFloat(cpm),
            dosage: parseFloat(dosage),
            timestamp: readingTimestamp,
            location: location || device.location.name,
            alertLevel: alertLevel,
            batteryLevel: battery,
            signalStrength: signal_strength
        });
        
        // Check for alerts and send notifications
        if (alertLevel !== 'safe') {
            await alertService.checkAndNotify(reading, device);
        }
        
        console.log(`📡 Data saved: ${device_id} - ${dosage.toFixed(3)} μSv/h (${alertLevel})`);
        
        res.json({ 
            success: true, 
            message: 'Data saved',
            readingId: reading._id,
            alertLevel: alertLevel
        });
    } catch (error) {
        console.error('Error saving reading:', error);
        res.status(500).json({ error: 'Server error', details: error.message });
    }
});

// Get latest reading from all devices
app.get('/api/radiation/all', async (req, res) => {
    try {
        const devices = await Device.find({ status: 'online' });
        const latestReadings = await Promise.all(
            devices.map(async (device) => {
                const reading = await Reading.getLatest(device._id);
                return {
                    device: {
                        deviceId: device.deviceId,
                        name: device.name,
                        location: device.location
                    },
                    reading: reading || null
                };
            })
        );
        
        res.json(latestReadings.filter(item => item.reading !== null));
    } catch (error) {
        console.error('Error fetching all readings:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get latest reading for specific device
app.get('/api/radiation/device/:id/latest', async (req, res) => {
    try {
        const device = await Device.findOne({ deviceId: req.params.id });
        if (!device) {
            return res.status(404).json({ error: 'Device not found' });
        }
        
        const reading = await Reading.getLatest(device._id);
        if (!reading) {
            return res.status(404).json({ error: 'No readings found' });
        }
        
        res.json(reading);
    } catch (error) {
        console.error('Error fetching latest reading:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get historical data for device
app.get('/api/radiation/device/:id/history', async (req, res) => {
    try {
        const device = await Device.findOne({ deviceId: req.params.id });
        if (!device) {
            return res.status(404).json({ error: 'Device not found' });
        }
        
        const hours = parseInt(req.query.hours) || 24;
        const startDate = new Date(Date.now() - hours * 60 * 60 * 1000);
        const endDate = new Date();
        
        const readings = await Reading.getInRange(device._id, startDate, endDate);
        res.json(readings);
    } catch (error) {
        console.error('Error fetching history:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get statistics
app.get('/api/radiation/stats', async (req, res) => {
    try {
        const deviceId = req.query.device_id;
        const hours = parseInt(req.query.hours) || 24;
        
        let device = null;
        if (deviceId) {
            device = await Device.findOne({ deviceId: deviceId });
            if (!device) {
                return res.status(404).json({ error: 'Device not found' });
            }
        }
        
        const stats = await Reading.getStatistics(device?._id, hours);
        const alertStats = await alertService.getAlertStatistics(hours);
        
        res.json({
            period: `${hours} hours`,
            device: device ? { deviceId: device.deviceId, name: device.name } : 'all',
            statistics: stats[0] || {},
            alerts: alertStats
        });
    } catch (error) {
        console.error('Error fetching statistics:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// ==================== ALERTS ====================

// Get active alerts
app.get('/api/alerts', async (req, res) => {
    try {
        const hours = parseInt(req.query.hours) || 24;
        const alerts = await alertService.getActiveAlerts(hours);
        res.json(alerts);
    } catch (error) {
        console.error('Error fetching alerts:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get alert statistics
app.get('/api/alerts/stats', async (req, res) => {
    try {
        const hours = parseInt(req.query.hours) || 24;
        const stats = await alertService.getAlertStatistics(hours);
        res.json(stats);
    } catch (error) {
        console.error('Error fetching alert stats:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// ==================== START SERVER ====================

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    console.log(`📊 Dashboard: http://localhost:${PORT}`);
    console.log(`📡 API endpoint: http://localhost:${PORT}/api/radiation`);
    console.log(`📱 Devices API: http://localhost:${PORT}/api/devices`);
    console.log(`🚨 Alerts API: http://localhost:${PORT}/api/alerts`);
});
