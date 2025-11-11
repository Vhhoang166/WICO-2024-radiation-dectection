# ☢️ IoT Radiation Detection & Monitoring System

**WICO 2024 Gold Medal Project**

Complete IoT radiation monitoring system with ESP32, Node.js backend, MongoDB database, and real-time web dashboard. Supports 15+ simultaneous devices, 10,000+ daily measurements, and automated alert system.

## 🚀 Quick Start

### Prerequisites

- **Node.js** v16+ ([Download](https://nodejs.org/))
- **MongoDB** (Local or [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) - Free tier available)

### Installation & Setup

```bash
# 1. Install dependencies
cd server
npm install

# 2. Setup MongoDB
# Option A: MongoDB Atlas (Recommended - Free)
#   - Sign up at https://www.mongodb.com/cloud/atlas
#   - Create free cluster
#   - Get connection string
# Option B: Local MongoDB
#   macOS: brew install mongodb-community && brew services start mongodb-community
#   Ubuntu: sudo apt-get install mongodb && sudo systemctl start mongodb
#   Windows: Download from mongodb.com

# 3. Create environment file
cp env.example .env

# 4. Edit .env file with your MongoDB URI
# For local: MONGODB_URI=mongodb://localhost:27017/radiation-monitor
# For Atlas: MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/radiation-monitor

# 5. Start server
npm start

# 6. In another terminal, run simulator (no hardware needed!)
cd server
npm run simulator

# 7. Open dashboard
# http://localhost:3000
```

### Run Everything Together

```bash
# From project root
npm run dev
# This starts both server and simulator
```

## 📁 Project Structure

```
IoT-Radiation-Project/
├── server/                 # Node.js Backend
│   ├── server.js          # Express API server
│   ├── simulator.js       # ESP32 simulator (for testing without hardware)
│   ├── env.example         # Environment variables template
│   ├── models/            # MongoDB models
│   │   ├── Device.js      # Device schema
│   │   └── Reading.js     # Reading schema
│   └── services/         # Business logic
│       └── alertService.js # Email alert service
│
├── firmware/              # ESP32 Firmware (PlatformIO)
│   ├── src/
│   │   ├── main.cpp       # Main firmware code
│   │   └── config.h       # Configuration file
│   └── platformio.ini     # PlatformIO configuration
│
└── frontend/              # Web Dashboard
    ├── index.html         # Dashboard HTML
    ├── script.js          # Frontend logic
    └── style.css          # Styling
```

## 🎯 Features

### Core Features
- ✅ **Real-time Monitoring** - Live radiation level updates every 5 seconds
- ✅ **Multi-Device Support** - Monitor 15+ devices simultaneously
- ✅ **MongoDB Storage** - Persistent data storage (10,000+ readings/day)
- ✅ **Real-Time Alerts** - Email notifications for dangerous radiation levels
- ✅ **Historical Charts** - 24-hour trend visualization with Chart.js
- ✅ **Device Management** - Register and track multiple devices
- ✅ **RESTful API** - Complete API for integration

### Dashboard Features
- Multi-device view with status indicators
- Real-time radiation level display with color coding
- Historical trend charts (24 hours)
- Device comparison charts
- Active alerts panel
- Device selector dropdown

### Alert System
- **Safe**: < 0.5 μSv/h (Green) - Normal background radiation
- **Warning**: 0.5 - 2.0 μSv/h (Yellow) - Elevated levels
- **Danger**: > 2.0 μSv/h (Red) - Email alert sent automatically

## 📡 API Endpoints

### Device Management
```
POST   /api/devices/register          Register new device
GET    /api/devices                   List all devices
GET    /api/devices/:id               Get device details
GET    /api/devices/:id/readings      Get device readings
```

### Radiation Data
```
POST   /api/radiation                 Receive ESP32 data
GET    /api/radiation/all             All devices latest readings
GET    /api/radiation/device/:id/latest    Device latest reading
GET    /api/radiation/device/:id/history   Historical data (24h)
GET    /api/radiation/stats          Statistics
```

### Alerts
```
GET    /api/alerts                    Active alerts (last 24h)
GET    /api/alerts/stats              Alert statistics
```

### Health
```
GET    /api/health                    Health check
```

## 🧪 Testing Without Hardware

The project includes a **simulator** that mimics ESP32 behavior:

```bash
# Terminal 1: Start server
cd server
npm start

# Terminal 2: Run simulator
cd server
npm run simulator
```

The simulator will:
- Create 3 virtual devices (ESP32_001, ESP32_002, ESP32_003)
- Send realistic radiation data every 5 seconds
- Simulate occasional radiation spikes (dangerous levels)
- Test alert system
- Generate data for charts

## 🔧 Configuration

### Environment Variables (.env)

```env
# MongoDB
MONGODB_URI=mongodb://localhost:27017/radiation-monitor

# Server
PORT=3000
NODE_ENV=development

# Email Alerts (Optional)
ALERT_EMAIL_FROM=your-email@gmail.com
ALERT_EMAIL_PASSWORD=your-app-password
ALERT_EMAIL_TO=admin@yourdomain.com
```

**For Gmail:**
1. Enable 2FA on your Google account
2. Generate App Password: https://myaccount.google.com/apppasswords
3. Use App Password (not regular password)

### Firmware Configuration

Edit `firmware/src/config.h`:

```cpp
#define WIFI_SSID "YOUR_WIFI"
#define WIFI_PASSWORD "YOUR_PASSWORD"
#define SERVER_URL "http://your-server:3000/api/radiation"
#define GEIGER_PIN 4
#define CONVERSION_FACTOR 0.0057  // SBM-20 tube
```

## 🛠️ Technologies

- **Backend**: Node.js, Express.js, MongoDB, Mongoose
- **Frontend**: HTML5, CSS3, JavaScript, Chart.js
- **Firmware**: ESP32, Arduino, PlatformIO
- **Communication**: HTTP/REST, JSON
- **Alerts**: Nodemailer (Email)

## 📊 Database Schema

### Device Model
```javascript
{
  deviceId: String (unique),
  name: String,
  location: { name, lat, lng },
  status: 'online' | 'offline',
  lastSeen: Date,
  batteryLevel: Number,
  signalStrength: Number,
  calibration: { conversionFactor, tubeType }
}
```

### Reading Model
```javascript
{
  deviceId: ObjectId (ref Device),
  cpm: Number,
  dosage: Number (μSv/h),
  timestamp: Date,
  location: String,
  alertLevel: 'safe' | 'warning' | 'danger'
}
```

## 🚀 Deployment

### Heroku
```bash
heroku create radiation-monitor-app
heroku addons:create mongolab:sandbox
heroku config:set MONGODB_URI=your-mongodb-uri
git push heroku main
```

### Railway
1. Connect GitHub repository
2. Add MongoDB service
3. Set environment variables
4. Deploy

## 🐛 Troubleshooting

### MongoDB Connection Failed
```bash
# Check if MongoDB is running
mongosh  # Should connect

# If not, start MongoDB
mongod  # Local
# Or check Atlas connection string
```

### Port 3000 Already in Use
```bash
# macOS/Linux
lsof -ti:3000 | xargs kill -9

# Windows
netstat -ano | findstr :3000
taskkill /PID <PID> /F
```

### Simulator Not Sending Data
- Check server is running
- Check MongoDB connection
- Verify .env file has correct MONGODB_URI

## 📝 Development

### Start Development Server
```bash
cd server
npm run dev  # Uses nodemon for auto-reload
```

### Upload Firmware (ESP32)
```bash
cd firmware
pio run --target upload
pio device monitor
```

## 🎓 Project Details

**World Invention Creativity Olympic 2024 - Gold Medal**

- **Team**: 5 engineers
- **Technologies**: Arduino, C/C++, Geiger-Müller Counter, IoT, Cloud Platform
- **Features**: 15+ simultaneous locations, 10,000+ daily measurements
- **Cost**: Under $200 per unit
- **Impact**: Made radiation safety monitoring accessible to 20+ institutions

## 📝 License

ISC

## 🤝 Contributing

Contributions welcome! Please feel free to submit a Pull Request.

---

**Made with ❤️ for radiation safety monitoring**
