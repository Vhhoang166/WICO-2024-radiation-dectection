# 📚 Project Explanation - Complete Overview

This document explains everything in the IoT Radiation Detection & Monitoring System project.

## 🎯 What is This Project?

This is a **complete IoT system** for monitoring radiation levels in real-time. It consists of three main parts:

1. **Hardware (ESP32)** - Reads radiation data from Geiger counter sensor
2. **Backend Server (Node.js)** - Stores data, processes alerts, provides API
3. **Frontend Dashboard (Web)** - Displays data, charts, and alerts in browser

**Key Achievement:** WICO 2024 Gold Medal Project - Supports 15+ devices, 10,000+ daily measurements.

---

## 🏗️ System Architecture

```
┌─────────────────┐
│  Geiger Counter │  ← Hardware sensor (detects radiation)
│   (Hardware)    │
└────────┬────────┘
         │ Pulses
         ▼
┌─────────────────┐
│  ESP32 Firmware │  ← Reads pulses, calculates CPM, sends to server
│   (Arduino C++) │
└────────┬────────┘
         │ HTTP POST
         ▼
┌─────────────────┐
│  Node.js Server │  ← Receives data, stores in MongoDB, checks alerts
│   (Express API) │
└────────┬────────┘
         │
         ├──► MongoDB  ← Database (stores all readings)
         │
         ├──► Email    ← Sends alerts when dangerous
         │
         └──► REST API  ← Provides data to frontend
              │
              ▼
┌─────────────────┐
│  Web Dashboard  │  ← Displays data, charts, alerts
│  (HTML/JS/CSS)  │
└─────────────────┘
```

---

## 📁 Project Structure Explained

### `/server` - Backend (Node.js)

This is the **brain** of the system. It handles all data processing, storage, and business logic.

#### `server.js` - Main Server File
**What it does:**
- Creates Express.js web server
- Connects to MongoDB database
- Defines all API endpoints
- Handles incoming data from ESP32
- Serves frontend files

**Key Features:**
- **Device Management**: Register and track multiple devices
- **Data Storage**: Saves all radiation readings to MongoDB
- **Alert Processing**: Checks readings and triggers alerts
- **API Endpoints**: Provides REST API for frontend

**Main Endpoints:**
```javascript
POST /api/radiation          // ESP32 sends data here
GET  /api/devices           // List all devices
GET  /api/radiation/all     // Get latest from all devices
GET  /api/alerts            // Get active alerts
```

#### `simulator.js` - ESP32 Simulator
**What it does:**
- Mimics ESP32 hardware behavior
- Generates realistic radiation data
- Sends data to server every 5 seconds
- Simulates 3 virtual devices
- Creates occasional radiation spikes (for testing alerts)

**Why it exists:**
- Test system without hardware
- Develop and debug without ESP32
- Demo the system easily

**How it works:**
1. Creates 3 virtual devices (ESP32_001, ESP32_002, ESP32_003)
2. Generates CPM (Counts Per Minute) values
3. Converts to μSv/h (Microsieverts per hour)
4. Sends HTTP POST requests to server
5. Occasionally creates dangerous spikes

#### `/models` - Database Models

**Device.js** - Device Schema
```javascript
{
  deviceId: "ESP32_001",        // Unique ID
  name: "Lab A - Room 101",     // Friendly name
  location: {                    // Where it's installed
    name: "Building A - Room 101",
    lat: 40.7128,               // GPS (optional)
    lng: -74.0060
  },
  status: "online",             // online/offline
  lastSeen: Date,               // Last data received
  batteryLevel: 85,             // Battery percentage
  signalStrength: -65,          // WiFi signal (dBm)
  calibration: {                 // Sensor calibration
    conversionFactor: 0.0057,   // CPM to μSv/h
    tubeType: "SBM-20"          // Geiger tube model
  }
}
```

**Reading.js** - Reading Schema
```javascript
{
  deviceId: ObjectId,           // Reference to Device
  cpm: 20.5,                    // Counts Per Minute
  dosage: 0.117,                // μSv/h (calculated)
  timestamp: Date,              // When reading was taken
  location: "Building A - Room 101",
  alertLevel: "safe",           // safe/warning/danger
  batteryLevel: 85,             // Device battery
  signalStrength: -65          // WiFi signal
}
```

#### `/services` - Business Logic

**alertService.js** - Alert System
**What it does:**
- Determines alert level (safe/warning/danger)
- Sends email notifications
- Prevents spam (max 1 alert per 5 minutes)
- Tracks alert statistics

**Alert Thresholds:**
- **Safe**: < 0.5 μSv/h (Green) - Normal background
- **Warning**: 0.5 - 2.0 μSv/h (Yellow) - Elevated
- **Danger**: > 2.0 μSv/h (Red) - Email alert sent

**How it works:**
1. Receives reading from server
2. Checks dosage against thresholds
3. If dangerous, sends email
4. Logs alert in database

---

### `/firmware` - ESP32 Code (Arduino C++)

This code runs on the ESP32 microcontroller. It reads the Geiger counter and sends data to the server.

#### `main.cpp` - Main Firmware Code
**What it does:**
- Connects to WiFi
- Reads Geiger counter pulses via interrupt
- Calculates CPM (Counts Per Minute)
- Converts CPM to μSv/h
- Sends data to server every 5 seconds
- Handles WiFi reconnection

**Key Functions:**

1. **`geigerPulse()`** - Interrupt Handler
   ```cpp
   // Called every time Geiger counter detects radiation
   void IRAM_ATTR geigerPulse() {
       pulseCount++;  // Increment counter
   }
   ```

2. **`calculateCPM()`** - CPM Calculation
   ```cpp
   // Counts pulses over 1 minute window
   // CPM = (pulses / time) * 60000
   ```

3. **`cpmToMicroSievert()`** - Conversion
   ```cpp
   // Converts CPM to radiation dose
   // μSv/h = CPM × Conversion Factor
   // SBM-20 tube: 0.0057 μSv/h per CPM
   ```

4. **`sendToServer()`** - HTTP POST
   ```cpp
   // Sends JSON data to server
   // Includes: device_id, cpm, dosage, location, etc.
   ```

**How it works:**
1. Setup: Connect WiFi, configure interrupt
2. Loop: Count pulses, calculate CPM every minute
3. Send: POST data to server every 5 seconds
4. Monitor: Check WiFi, reconnect if needed

#### `config.h` - Configuration File
**What it contains:**
- WiFi credentials
- Server URL
- Geiger counter pin number
- Conversion factor (depends on tube type)
- Device location
- Alert thresholds

**Why separate file:**
- Easy to configure without editing main code
- Different settings for different deployments
- Version control friendly

---

### `/frontend` - Web Dashboard

This is what users see in their browser. A beautiful, real-time dashboard showing all radiation data.

#### `index.html` - Dashboard Structure
**What it contains:**
- Device selector dropdown
- Single device view (detailed)
- Multi-device grid view
- Chart containers
- Alerts panel
- Status indicators

**Layout:**
```
┌─────────────────────────────┐
│  Header: Title & Subtitle   │
├─────────────────────────────┤
│  Device Selector            │
├─────────────────────────────┤
│  Current Reading (Large)    │
├─────────────────────────────┤
│  Stats Grid (4 cards)       │
├─────────────────────────────┤
│  Charts (2 charts)          │
├─────────────────────────────┤
│  Alerts Panel               │
└─────────────────────────────┘
```

#### `script.js` - Frontend Logic
**What it does:**
- Fetches data from API
- Updates dashboard in real-time
- Manages device selection
- Creates and updates charts
- Displays alerts
- Handles errors

**Key Functions:**

1. **`loadDevices()`** - Load device list
   ```javascript
   // Fetches all devices from API
   // Populates device selector dropdown
   ```

2. **`loadData()`** - Load radiation data
   ```javascript
   // Fetches latest readings
   // Updates dashboard display
   // Called every 5 seconds
   ```

3. **`initCharts()`** - Initialize charts
   ```javascript
   // Creates Chart.js instances
   // Trend chart (24h history)
   // Comparison chart (all devices)
   ```

4. **`loadAlerts()`** - Load alerts
   ```javascript
   // Fetches active alerts
   // Displays in alerts panel
   ```

**Data Flow:**
```
User opens dashboard
    ↓
Load devices list
    ↓
Select device (or "All")
    ↓
Fetch data from API
    ↓
Update UI (every 5 seconds)
    ↓
Update charts (every 30 seconds)
```

#### `style.css` - Styling
**What it does:**
- Beautiful gradient background
- Glass-morphism effects (frosted glass)
- Color-coded safety levels
- Responsive design (mobile-friendly)
- Smooth animations

**Color Scheme:**
- **Safe**: Green (#51cf66)
- **Warning**: Yellow (#ffd43b)
- **Danger**: Red (#ff6b6b)
- **Background**: Purple gradient

---

## 🔄 Data Flow - How Everything Works Together

### Step-by-Step Process:

1. **Geiger Counter Detects Radiation**
   - Sensor detects ionizing radiation
   - Sends electrical pulse to ESP32

2. **ESP32 Counts Pulses**
   - Interrupt handler counts each pulse
   - Calculates CPM over 1-minute window
   - Converts to μSv/h using conversion factor

3. **ESP32 Sends to Server**
   - Creates JSON payload:
     ```json
     {
       "device_id": "ESP32_001",
       "cpm": 20.5,
       "dosage": 0.117,
       "timestamp": 1234567890,
       "location": "Building A - Room 101"
     }
     ```
   - HTTP POST to `/api/radiation`

4. **Server Processes Data**
   - Validates incoming data
   - Finds or creates device record
   - Saves reading to MongoDB
   - Determines alert level
   - Triggers email if dangerous

5. **Frontend Displays Data**
   - Fetches latest data from API
   - Updates dashboard display
   - Updates charts
   - Shows alerts if any

---

## 🗄️ Database Structure

### MongoDB Collections

**devices** - Stores device information
```javascript
{
  _id: ObjectId,
  deviceId: "ESP32_001",
  name: "Lab A - Room 101",
  location: { name: "Building A - Room 101" },
  status: "online",
  lastSeen: ISODate("2024-11-11T10:30:00Z"),
  batteryLevel: 85,
  signalStrength: -65,
  calibration: {
    conversionFactor: 0.0057,
    tubeType: "SBM-20"
  },
  createdAt: ISODate("2024-11-01T00:00:00Z"),
  updatedAt: ISODate("2024-11-11T10:30:00Z")
}
```

**readings** - Stores all radiation measurements
```javascript
{
  _id: ObjectId,
  deviceId: ObjectId("..."),  // Reference to device
  cpm: 20.5,
  dosage: 0.117,
  timestamp: ISODate("2024-11-11T10:30:00Z"),
  location: "Building A - Room 101",
  alertLevel: "safe",
  batteryLevel: 85,
  signalStrength: -65,
  createdAt: ISODate("2024-11-11T10:30:00Z")
}
```

**Indexes** (for fast queries):
- `deviceId` + `timestamp` (compound)
- `timestamp` (for time-range queries)
- `alertLevel` (for alert queries)

---

## 🔌 API Endpoints Explained

### Device Management

**POST /api/devices/register**
- Registers new device or updates existing
- Body: `{ device_id, name, location, calibration }`
- Returns: Device object

**GET /api/devices**
- Lists all registered devices
- Returns: Array of device objects

**GET /api/devices/:id**
- Gets specific device details
- Returns: Device object

**GET /api/devices/:id/readings**
- Gets all readings for a device
- Query params: `?hours=24&limit=100`
- Returns: Array of reading objects

### Radiation Data

**POST /api/radiation**
- Receives data from ESP32
- Body: `{ device_id, cpm, dosage, timestamp, location }`
- Returns: `{ success: true, alertLevel: "safe" }`

**GET /api/radiation/all**
- Gets latest reading from all devices
- Returns: Array of `{ device, reading }` objects

**GET /api/radiation/device/:id/latest**
- Gets latest reading for specific device
- Returns: Reading object

**GET /api/radiation/device/:id/history**
- Gets historical data
- Query params: `?hours=24`
- Returns: Array of reading objects

**GET /api/radiation/stats**
- Gets statistics
- Query params: `?device_id=ESP32_001&hours=24`
- Returns: Statistics object

### Alerts

**GET /api/alerts**
- Gets active alerts (last 24h)
- Query params: `?hours=24`
- Returns: Array of alert objects

**GET /api/alerts/stats**
- Gets alert statistics
- Returns: Statistics object

### Health

**GET /api/health**
- Health check endpoint
- Returns: `{ status: "ok", database: "connected" }`

---

## 🎨 Frontend Features Explained

### Device Selector
- Dropdown to choose device
- "All Devices" shows grid view
- Individual device shows detailed view
- Refresh button to reload device list

### Single Device View
- Large radiation level display (color-coded)
- Stats cards: CPM, Device ID, Location, Last Update
- Historical trend chart (24 hours)
- Updates every 5 seconds

### Multi-Device View
- Grid of device cards
- Each card shows:
  - Device name and status
  - Current radiation level
  - CPM value
  - Location
  - Last update time
- Comparison chart (bar chart)

### Charts
- **Trend Chart**: Line chart showing 24-hour history
- **Comparison Chart**: Bar chart comparing all devices
- Auto-updates every 30 seconds
- Uses Chart.js library

### Alerts Panel
- Shows active alerts (warning/danger)
- Each alert shows:
  - Device name
  - Radiation level
  - Location
  - Time
  - Alert level (color-coded)

---

## 🔧 Configuration Files

### `server/env.example`
Environment variables template:
- `MONGODB_URI` - Database connection string
- `PORT` - Server port (default: 3000)
- `ALERT_EMAIL_*` - Email configuration

### `firmware/src/config.h`
Firmware configuration:
- WiFi credentials
- Server URL
- Geiger counter pin
- Conversion factor
- Device location

### `package.json` (root)
Project scripts:
- `npm start` - Start server
- `npm run dev` - Start server + simulator
- `npm run simulator` - Run simulator only

---

## 🧪 Testing Without Hardware

### Simulator Features

The `simulator.js` creates 3 virtual devices:

1. **ESP32_001** - Lab A - Room 101
   - Base CPM: 20 (normal background)
   - Variation: ±5 CPM

2. **ESP32_002** - Lab B - Room 205
   - Base CPM: 25
   - Variation: ±5 CPM

3. **ESP32_003** - Storage - Basement
   - Base CPM: 30 (slightly higher)
   - Variation: ±8 CPM

**Simulation Features:**
- Realistic CPM values
- Random variations
- Occasional radiation spikes (1% chance)
- Battery level simulation
- Signal strength simulation

**Why Use Simulator:**
- Test without hardware
- Develop features easily
- Demo the system
- Test alert system
- Generate test data

---

## 📊 Key Metrics & Units

### Radiation Units

**CPM (Counts Per Minute)**
- Raw count from Geiger counter
- Number of radiation pulses detected per minute
- Typical background: 10-30 CPM

**μSv/h (Microsieverts per hour)**
- Radiation dose rate
- Standard unit for radiation monitoring
- Typical background: 0.1-0.3 μSv/h
- Dangerous: > 2.0 μSv/h

**Conversion:**
```
μSv/h = CPM × Conversion Factor
```

**Conversion Factors (by tube type):**
- SBM-20: 0.0057 μSv/h per CPM
- J305: 0.0081 μSv/h per CPM
- LND-712: 0.0065 μSv/h per CPM

### Alert Thresholds

- **Safe**: < 0.5 μSv/h
  - Normal background radiation
  - No action needed

- **Warning**: 0.5 - 2.0 μSv/h
  - Elevated levels
  - Monitor closely
  - Limit exposure time

- **Danger**: > 2.0 μSv/h
  - Dangerous levels
  - Email alert sent
  - Evacuation may be needed

---

## 🚀 How to Use This Project

### For Development:
1. Run simulator to test without hardware
2. Modify code and see changes
3. Test API endpoints
4. Develop new features

### For Production:
1. Configure ESP32 firmware
2. Upload to hardware
3. Deploy server to cloud
4. Connect Geiger counter
5. Monitor in real-time

### For Demo:
1. Start server
2. Run simulator
3. Open dashboard
4. Show features to audience

---

## 🎓 Technical Details

### Technologies Used

**Backend:**
- Node.js - JavaScript runtime
- Express.js - Web framework
- MongoDB - NoSQL database
- Mongoose - MongoDB ODM
- Nodemailer - Email service

**Frontend:**
- HTML5 - Structure
- CSS3 - Styling
- JavaScript (ES6+) - Logic
- Chart.js - Data visualization

**Firmware:**
- Arduino C++ - Programming language
- ESP32 - Microcontroller
- PlatformIO - Development platform

**Communication:**
- HTTP/REST - API protocol
- JSON - Data format
- WiFi - Network connection

### Performance

- **Data Rate**: 1 reading per 5 seconds per device
- **Capacity**: 10,000+ readings per day
- **Devices**: Supports 15+ simultaneous devices
- **Response Time**: < 100ms API response
- **Storage**: MongoDB handles millions of readings

---

## 📝 Summary

This project is a **complete IoT system** for radiation monitoring:

1. **Hardware** (ESP32) reads radiation from Geiger counter
2. **Backend** (Node.js) stores data and processes alerts
3. **Frontend** (Web) displays data beautifully
4. **Database** (MongoDB) stores all historical data
5. **Simulator** allows testing without hardware

**Key Features:**
- Real-time monitoring
- Multi-device support
- Automated alerts
- Historical data
- Beautiful dashboard

**Perfect for:**
- Laboratories
- Industrial facilities
- Educational institutions
- Research projects
- Safety monitoring

---

**This is a production-ready system that won Gold Medal at WICO 2024! 🏆**

