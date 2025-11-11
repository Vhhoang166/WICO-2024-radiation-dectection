const mongoose = require('mongoose');

const deviceSchema = new mongoose.Schema({
    deviceId: {
        type: String,
        required: true,
        unique: true,
        index: true,
        trim: true
    },
    name: {
        type: String,
        default: function() { return this.deviceId; },
        trim: true
    },
    location: {
        name: { 
            type: String, 
            required: true,
            trim: true
        },
        lat: { 
            type: Number,
            min: -90,
            max: 90
        },
        lng: { 
            type: Number,
            min: -180,
            max: 180
        }
    },
    status: {
        type: String,
        enum: ['online', 'offline'],
        default: 'offline',
        index: true
    },
    lastSeen: {
        type: Date,
        default: Date.now,
        index: true
    },
    batteryLevel: {
        type: Number,
        min: 0,
        max: 100
    },
    signalStrength: {
        type: Number,
        min: -120,
        max: 0
    },
    calibration: {
        conversionFactor: { 
            type: Number, 
            default: 0.0057,
            min: 0
        },
        tubeType: { 
            type: String, 
            default: 'SBM-20',
            enum: ['SBM-20', 'J305', 'LND-712', 'Other']
        }
    },
    metadata: {
        firmwareVersion: String,
        hardwareVersion: String,
        notes: String
    }
}, {
    timestamps: true
});

// Indexes for faster queries
deviceSchema.index({ status: 1, lastSeen: -1 });
deviceSchema.index({ 'location.name': 1 });

// Method to update device status
deviceSchema.methods.updateStatus = function(isOnline, battery, signal) {
    this.status = isOnline ? 'online' : 'offline';
    this.lastSeen = new Date();
    if (battery !== undefined) this.batteryLevel = battery;
    if (signal !== undefined) this.signalStrength = signal;
    return this.save();
};

// Static method to find offline devices (not seen in last 5 minutes)
deviceSchema.statics.findOfflineDevices = function() {
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    return this.find({
        status: 'online',
        lastSeen: { $lt: fiveMinutesAgo }
    });
};

module.exports = mongoose.model('Device', deviceSchema);

