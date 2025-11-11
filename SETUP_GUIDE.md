# 📖 Setup Guide - Detailed Instructions

Complete step-by-step guide to set up and run the IoT Radiation Monitoring System.

## 📋 Table of Contents

1. [Prerequisites](#prerequisites)
2. [MongoDB Setup](#mongodb-setup)
3. [Project Setup](#project-setup)
4. [Running the System](#running-the-system)
5. [Configuration](#configuration)
6. [Testing](#testing)
7. [Troubleshooting](#troubleshooting)

## Prerequisites

### Required Software

1. **Node.js** (v16 or higher)
   - Download: https://nodejs.org/
   - Verify: `node -v` should show v16.x or higher
   - Verify: `npm -v` should show version number

2. **MongoDB** (Choose one option)
   - **Option A**: MongoDB Atlas (Cloud - Free tier) - Recommended
   - **Option B**: Local MongoDB installation

### Optional Software

- **VS Code** - For code editing
- **PlatformIO** - Only if uploading firmware to ESP32
- **Git** - For version control

## MongoDB Setup

### Option A: MongoDB Atlas (Recommended)

1. **Create Account**
   - Go to: https://www.mongodb.com/cloud/atlas
   - Click "Try Free" or "Sign Up"
   - Create account (free tier available)

2. **Create Cluster**
   - Click "Build a Database"
   - Choose "FREE" (M0) tier
   - Select cloud provider and region (choose closest to you)
   - Click "Create"

3. **Create Database User**
   - Go to "Database Access" in left menu
   - Click "Add New Database User"
   - Choose "Password" authentication
   - Enter username and password (save these!)
   - Set user privileges to "Read and write to any database"
   - Click "Add User"

4. **Configure Network Access**
   - Go to "Network Access" in left menu
   - Click "Add IP Address"
   - Click "Allow Access from Anywhere" (for development)
   - Or add your specific IP address
   - Click "Confirm"

5. **Get Connection String**
   - Go to "Database" in left menu
   - Click "Connect" on your cluster
   - Choose "Connect your application"
   - Copy the connection string
   - Replace `<password>` with your database user password
   - Example: `mongodb+srv://username:password@cluster0.xxxxx.mongodb.net/radiation-monitor`

### Option B: Local MongoDB

#### macOS
```bash
# Install using Homebrew
brew tap mongodb/brew
brew install mongodb-community

# Start MongoDB
brew services start mongodb-community

# Verify it's running
mongosh
```

#### Ubuntu/Debian
```bash
# Install MongoDB
sudo apt-get update
sudo apt-get install -y mongodb

# Start MongoDB
sudo systemctl start mongodb
sudo systemctl enable mongodb

# Verify it's running
mongosh
```

#### Windows
1. Download MongoDB Community Server from: https://www.mongodb.com/try/download/community
2. Run installer
3. Choose "Complete" installation
4. Install as Windows Service
5. MongoDB Compass will be installed (optional GUI)

## Project Setup

### Step 1: Install Dependencies

```bash
# Navigate to server directory
cd server

# Install Node.js packages
npm install
```

This will install:
- express - Web framework
- mongoose - MongoDB driver
- cors - CORS middleware
- nodemailer - Email service
- dotenv - Environment variables

### Step 2: Create Environment File

```bash
# Copy example file
cp env.example .env

# Edit .env file with your favorite editor
nano .env
# or
code .env
# or
vim .env
```

### Step 3: Configure Environment Variables

Edit `server/.env` file:

```env
# MongoDB Connection String
# For Atlas:
MONGODB_URI=mongodb+srv://username:password@cluster0.xxxxx.mongodb.net/radiation-monitor?retryWrites=true&w=majority

# For Local:
# MONGODB_URI=mongodb://localhost:27017/radiation-monitor

# Server Configuration
PORT=3000
NODE_ENV=development

# Email Alerts (Optional - for production)
# ALERT_EMAIL_FROM=your-email@gmail.com
# ALERT_EMAIL_PASSWORD=your-app-password
# ALERT_EMAIL_TO=admin@yourdomain.com
```

**Important Notes:**
- Replace `username` and `password` with your MongoDB Atlas credentials
- Replace `cluster0.xxxxx` with your actual cluster address
- For Gmail, use App Password (not regular password)

## Running the System

### Method 1: Run Server and Simulator Separately

**Terminal 1 - Start Server:**
```bash
cd server
npm start
```

You should see:
```
✅ MongoDB connected: mongodb+srv://***@...
🚀 Server running on http://localhost:3000
📊 Dashboard: http://localhost:3000
📡 API endpoint: http://localhost:3000/api/radiation
```

**Terminal 2 - Start Simulator:**
```bash
cd server
npm run simulator
```

You should see:
```
🚀 Starting ESP32 Simulator...
📱 Registering devices...
✅ Registered: ESP32_001 - Lab A - Room 101
✅ Registered: ESP32_002 - Lab B - Room 205
✅ Registered: ESP32_003 - Storage - Basement
📊 Sending data every 5 seconds...
🟢 ESP32_001: 0.114 μSv/h (20.0 CPM) - safe
```

### Method 2: Run Everything Together

From project root:
```bash
npm run dev
```

This starts both server and simulator in parallel.

### Access Dashboard

Open your web browser and navigate to:
```
http://localhost:3000
```

You should see:
- Dashboard with 3 devices
- Real-time radiation readings
- Charts updating automatically
- Device status indicators

## Configuration

### Email Alerts Setup (Optional)

1. **Gmail Setup:**
   - Enable 2-Factor Authentication on your Google account
   - Go to: https://myaccount.google.com/apppasswords
   - Generate App Password for "Mail"
   - Copy the 16-character password

2. **Update .env:**
   ```env
   ALERT_EMAIL_FROM=your-email@gmail.com
   ALERT_EMAIL_PASSWORD=your-16-char-app-password
   ALERT_EMAIL_TO=admin@yourdomain.com
   ```

3. **Restart Server:**
   ```bash
   # Stop server (Ctrl+C)
   npm start
   ```

### Firmware Configuration (For ESP32 Hardware)

If you have ESP32 hardware:

1. **Edit `firmware/src/config.h`:**
   ```cpp
   #define WIFI_SSID "YOUR_WIFI_NAME"
   #define WIFI_PASSWORD "YOUR_WIFI_PASSWORD"
   #define SERVER_URL "http://your-server-ip:3000/api/radiation"
   #define GEIGER_PIN 4
   #define CONVERSION_FACTOR 0.0057
   ```

2. **Upload Firmware:**
   ```bash
   cd firmware
   pio run --target upload
   ```

## Testing

### Test API Endpoints

Use the included `test.http` file or test manually:

**Health Check:**
```bash
curl http://localhost:3000/api/health
```

**Get All Devices:**
```bash
curl http://localhost:3000/api/devices
```

**Get Latest Readings:**
```bash
curl http://localhost:3000/api/radiation/all
```

**Get Active Alerts:**
```bash
curl http://localhost:3000/api/alerts
```

### Test Dashboard

1. Open: http://localhost:3000
2. Verify:
   - 3 devices are visible
   - Data updates every 5 seconds
   - Charts display correctly
   - Device selector works
   - Alerts panel shows (if any alerts)

### Test Simulator

The simulator should:
- Register 3 devices automatically
- Send data every 5 seconds
- Occasionally trigger radiation spikes (dangerous levels)
- Show status in terminal

## Troubleshooting

### Problem: MongoDB Connection Failed

**Symptoms:**
```
❌ MongoDB connection error: ...
```

**Solutions:**
1. **For Atlas:**
   - Verify connection string is correct
   - Check IP address is whitelisted
   - Verify username/password are correct
   - Check cluster is running (not paused)

2. **For Local:**
   - Check MongoDB is running: `mongosh`
   - Start MongoDB: `mongod` or `brew services start mongodb-community`
   - Check port 27017 is not blocked

### Problem: Port 3000 Already in Use

**Symptoms:**
```
Error: listen EADDRINUSE: address already in use :::3000
```

**Solutions:**
```bash
# macOS/Linux
lsof -ti:3000 | xargs kill -9

# Windows
netstat -ano | findstr :3000
taskkill /PID <PID> /F

# Or change PORT in .env file
PORT=3001
```

### Problem: Simulator Not Sending Data

**Symptoms:**
- Simulator runs but no data appears in dashboard

**Solutions:**
1. Verify server is running first
2. Check server URL in simulator.js matches your server
3. Check MongoDB connection is working
4. Look for errors in server console

### Problem: Dashboard Shows "No Devices"

**Symptoms:**
- Dashboard loads but shows "No devices online"

**Solutions:**
1. Verify simulator is running
2. Check browser console for errors (F12)
3. Verify API endpoint: http://localhost:3000/api/devices
4. Check server logs for errors

### Problem: Email Alerts Not Working

**Symptoms:**
- Alerts triggered but no email sent

**Solutions:**
1. Verify .env has correct email credentials
2. For Gmail, use App Password (not regular password)
3. Check server logs for email errors
4. Verify ALERT_EMAIL_TO is set

## Next Steps

After successful setup:

1. **Explore Dashboard:**
   - Try device selector
   - View historical charts
   - Check alerts panel

2. **Test Alert System:**
   - Simulator will occasionally trigger spikes
   - Check email (if configured)
   - View alerts in dashboard

3. **Deploy to Cloud:**
   - See README.md for deployment options
   - Heroku, Railway, or Vercel

4. **Connect Real Hardware:**
   - Configure firmware
   - Upload to ESP32
   - Connect Geiger counter

## Support

If you encounter issues:

1. Check this guide first
2. Review README.md
3. Check server logs for errors
4. Verify all prerequisites are installed
5. Ensure MongoDB connection is working

---

**Happy Monitoring! ☢️**

