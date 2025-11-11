const Reading = require('../models/Reading');
const Device = require('../models/Device');
const nodemailer = require('nodemailer');

// Alert thresholds (μSv/h)
const ALERT_THRESHOLDS = {
    safe: 0.5,
    warning: 1.0,
    danger: 2.0
};

// Email transporter configuration
let transporter = null;

function initializeEmail() {
    if (process.env.ALERT_EMAIL_FROM && process.env.ALERT_EMAIL_PASSWORD) {
        transporter = nodemailer.createTransport({
            service: process.env.ALERT_EMAIL_SERVICE || 'gmail',
            auth: {
                user: process.env.ALERT_EMAIL_FROM,
                pass: process.env.ALERT_EMAIL_PASSWORD
            }
        });
        console.log('✅ Email alert service initialized');
    } else {
        console.log('⚠️ Email alerts not configured (set ALERT_EMAIL_FROM and ALERT_EMAIL_PASSWORD)');
    }
}

// Initialize on module load
initializeEmail();

/**
 * Determine alert level based on dosage
 */
function getAlertLevel(dosage) {
    if (dosage >= ALERT_THRESHOLDS.danger) return 'danger';
    if (dosage >= ALERT_THRESHOLDS.warning) return 'warning';
    return 'safe';
}

/**
 * Check if alert should be sent (avoid spam)
 */
async function shouldSendAlert(deviceId, alertLevel) {
    if (alertLevel === 'safe') return false;
    
    // Check if alert was sent in last 5 minutes for this device
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    const recentAlert = await Reading.findOne({
        deviceId: deviceId,
        alertLevel: { $in: ['warning', 'danger'] },
        timestamp: { $gte: fiveMinutesAgo }
    });
    
    return !recentAlert;
}

/**
 * Send email alert
 */
async function sendEmailAlert(reading, device) {
    if (!transporter || !process.env.ALERT_EMAIL_TO) {
        console.log('⚠️ Email not configured, skipping email alert');
        return false;
    }
    
    const { dosage, alertLevel, location, timestamp } = reading;
    const { name, deviceId } = device;
    
    const subject = `⚠️ Radiation Alert: ${alertLevel.toUpperCase()} - ${name}`;
    const severity = alertLevel === 'danger' ? '🔴 CRITICAL' : '🟡 WARNING';
    
    const html = `
        <h2>${severity} - Radiation Alert Detected</h2>
        <hr>
        <table style="border-collapse: collapse; width: 100%;">
            <tr>
                <td style="padding: 8px; font-weight: bold;">Device:</td>
                <td style="padding: 8px;">${name} (${deviceId})</td>
            </tr>
            <tr>
                <td style="padding: 8px; font-weight: bold;">Location:</td>
                <td style="padding: 8px;">${location}</td>
            </tr>
            <tr>
                <td style="padding: 8px; font-weight: bold;">Radiation Level:</td>
                <td style="padding: 8px; color: ${alertLevel === 'danger' ? 'red' : 'orange'}; font-size: 1.2em;">
                    <strong>${dosage.toFixed(3)} μSv/h</strong>
                </td>
            </tr>
            <tr>
                <td style="padding: 8px; font-weight: bold;">CPM:</td>
                <td style="padding: 8px;">${reading.cpm.toFixed(0)}</td>
            </tr>
            <tr>
                <td style="padding: 8px; font-weight: bold;">Alert Level:</td>
                <td style="padding: 8px;">
                    <strong style="text-transform: uppercase;">${alertLevel}</strong>
                </td>
            </tr>
            <tr>
                <td style="padding: 8px; font-weight: bold;">Time:</td>
                <td style="padding: 8px;">${new Date(timestamp).toLocaleString()}</td>
            </tr>
        </table>
        <hr>
        <p><strong>Action Required:</strong></p>
        <ul>
            ${alertLevel === 'danger' 
                ? '<li>Evacuate the area immediately</li><li>Contact emergency services</li><li>Do not return until cleared by authorities</li>'
                : '<li>Monitor the situation closely</li><li>Limit exposure time</li><li>Consider evacuation if levels increase</li>'
            }
        </ul>
        <p style="color: #666; font-size: 0.9em; margin-top: 20px;">
            This is an automated alert from the Radiation Monitoring System.
        </p>
    `;
    
    const text = `
Radiation Alert Detected!

Device: ${name} (${deviceId})
Location: ${location}
Radiation Level: ${dosage.toFixed(3)} μSv/h
CPM: ${reading.cpm.toFixed(0)}
Alert Level: ${alertLevel.toUpperCase()}
Time: ${new Date(timestamp).toLocaleString()}

Action Required:
${alertLevel === 'danger' 
    ? '- Evacuate the area immediately\n- Contact emergency services\n- Do not return until cleared'
    : '- Monitor the situation closely\n- Limit exposure time\n- Consider evacuation if levels increase'
}
    `;
    
    try {
        await transporter.sendMail({
            from: process.env.ALERT_EMAIL_FROM,
            to: process.env.ALERT_EMAIL_TO,
            subject: subject,
            text: text,
            html: html
        });
        console.log(`✅ Alert email sent for device ${deviceId} (${alertLevel})`);
        return true;
    } catch (error) {
        console.error('❌ Error sending alert email:', error);
        return false;
    }
}

/**
 * Check reading and send alert if needed
 */
async function checkAndNotify(reading, device) {
    try {
        const { dosage, alertLevel } = reading;
        
        // Only send alerts for warning or danger levels
        if (alertLevel === 'safe') {
            return { sent: false, reason: 'safe_level' };
        }
        
        // Check if we should send (avoid spam)
        const shouldSend = await shouldSendAlert(device._id, alertLevel);
        if (!shouldSend) {
            return { sent: false, reason: 'recent_alert_sent' };
        }
        
        // Send email alert
        const emailSent = await sendEmailAlert(reading, device);
        
        // Log alert
        console.log(`🚨 ALERT: Device ${device.deviceId} - ${dosage.toFixed(3)} μSv/h (${alertLevel})`);
        
        return {
            sent: emailSent,
            alertLevel: alertLevel,
            dosage: dosage,
            deviceId: device.deviceId
        };
    } catch (error) {
        console.error('Error in alert service:', error);
        return { sent: false, error: error.message };
    }
}

/**
 * Get active alerts (last 24 hours)
 */
async function getActiveAlerts(hours = 24) {
    const startDate = new Date(Date.now() - hours * 60 * 60 * 1000);
    
    const alerts = await Reading.find({
        alertLevel: { $in: ['warning', 'danger'] },
        timestamp: { $gte: startDate }
    })
    .sort({ timestamp: -1 })
    .populate('deviceId', 'deviceId name location')
    .limit(100);
    
    return alerts;
}

/**
 * Get alert statistics
 */
async function getAlertStatistics(hours = 24) {
    const startDate = new Date(Date.now() - hours * 60 * 60 * 1000);
    
    const stats = await Reading.aggregate([
        {
            $match: {
                timestamp: { $gte: startDate },
                alertLevel: { $in: ['warning', 'danger'] }
            }
        },
        {
            $group: {
                _id: '$alertLevel',
                count: { $sum: 1 },
                avgDosage: { $avg: '$dosage' },
                maxDosage: { $max: '$dosage' }
            }
        }
    ]);
    
    return stats;
}

module.exports = {
    checkAndNotify,
    getActiveAlerts,
    getAlertStatistics,
    getAlertLevel,
    ALERT_THRESHOLDS,
    initializeEmail
};

