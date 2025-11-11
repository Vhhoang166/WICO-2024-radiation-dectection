const mongoose = require('mongoose');

const readingSchema = new mongoose.Schema({
    deviceId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Device',
        required: true,
        index: true
    },
    cpm: {
        type: Number,
        required: true,
        min: 0,
        validate: {
            validator: function(v) {
                return v >= 0 && v < 1000000; // Reasonable CPM range
            },
            message: 'CPM must be between 0 and 1,000,000'
        }
    },
    dosage: {
        type: Number,
        required: true,
        min: 0,
        validate: {
            validator: function(v) {
                return v >= 0 && v < 1000; // Reasonable dosage range (μSv/h)
            },
            message: 'Dosage must be between 0 and 1000 μSv/h'
        }
    },
    timestamp: {
        type: Date,
        required: true,
        default: Date.now,
        index: true
    },
    location: {
        type: String,
        required: true,
        trim: true,
        index: true
    },
    alertLevel: {
        type: String,
        enum: ['safe', 'warning', 'danger'],
        default: 'safe',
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
    }
}, {
    timestamps: true
});

// Compound indexes for efficient queries
readingSchema.index({ deviceId: 1, timestamp: -1 });
readingSchema.index({ timestamp: -1 });
readingSchema.index({ alertLevel: 1, timestamp: -1 });
readingSchema.index({ location: 1, timestamp: -1 });

// TTL index to auto-delete old readings (optional - keep 1 year)
// readingSchema.index({ timestamp: 1 }, { expireAfterSeconds: 31536000 });

// Static method to get latest reading for a device
readingSchema.statics.getLatest = function(deviceId) {
    return this.findOne({ deviceId })
        .sort({ timestamp: -1 })
        .populate('deviceId', 'deviceId name location status');
};

// Static method to get readings in time range
readingSchema.statics.getInRange = function(deviceId, startDate, endDate) {
    const query = { timestamp: { $gte: startDate, $lte: endDate } };
    if (deviceId) query.deviceId = deviceId;
    return this.find(query)
        .sort({ timestamp: 1 })
        .populate('deviceId', 'deviceId name location');
};

// Static method to get statistics
readingSchema.statics.getStatistics = function(deviceId, hours = 24) {
    const startDate = new Date(Date.now() - hours * 60 * 60 * 1000);
    const query = { timestamp: { $gte: startDate } };
    if (deviceId) query.deviceId = deviceId;
    
    return this.aggregate([
        { $match: query },
        {
            $group: {
                _id: null,
                avgCPM: { $avg: '$cpm' },
                avgDosage: { $avg: '$dosage' },
                maxDosage: { $max: '$dosage' },
                minDosage: { $min: '$dosage' },
                count: { $sum: 1 },
                alerts: {
                    $sum: {
                        $cond: [{ $ne: ['$alertLevel', 'safe'] }, 1, 0]
                    }
                }
            }
        }
    ]);
};

module.exports = mongoose.model('Reading', readingSchema);

