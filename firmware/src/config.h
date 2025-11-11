#ifndef CONFIG_H
#define CONFIG_H

// ==================== WiFi Configuration ====================
// Option 1: Hardcode WiFi credentials
#define WIFI_SSID "YOUR_WIFI_SSID"
#define WIFI_PASSWORD "YOUR_WIFI_PASSWORD"

// Option 2: Use WiFiManager (recommended for production)
// Uncomment to enable WiFiManager web portal
// #define USE_WIFI_MANAGER

// ==================== Server Configuration ====================
// Local development
#define SERVER_URL "http://192.168.1.100:3000/api/radiation"

// Cloud deployment (update with your server URL)
// #define SERVER_URL "https://your-app.herokuapp.com/api/radiation"

// ==================== Geiger Counter Configuration ====================
// GPIO pin connected to Geiger counter output
#define GEIGER_PIN 4

// Conversion factor: μSv/h per CPM
// SBM-20 tube: ~0.0057 μSv/h per CPM
// J305 tube: ~0.0081 μSv/h per CPM
// LND-712 tube: ~0.0065 μSv/h per CPM
#define CONVERSION_FACTOR 0.0057

// Geiger tube type
#define TUBE_TYPE "SBM-20"

// ==================== Device Configuration ====================
// Device location (will be sent with each reading)
#define DEVICE_LOCATION "Building_A_Room_101"

// Device ID will be auto-generated from MAC address
// Format: ESP32_XXXXXXXX

// ==================== Timing Configuration ====================
// Send data interval (milliseconds)
#define SEND_INTERVAL 5000  // 5 seconds

// CPM calculation window (milliseconds)
#define CPM_WINDOW 60000    // 1 minute

// Minimum time between readings (milliseconds)
#define MIN_READING_INTERVAL 1000  // 1 second

// ==================== Alert Thresholds (μSv/h) ====================
#define SAFE_THRESHOLD 0.5
#define WARNING_THRESHOLD 1.0
#define DANGER_THRESHOLD 2.0

// ==================== Hardware Configuration ====================
// Battery monitoring (if available)
// #define BATTERY_PIN A0

// Signal strength reporting
#define REPORT_SIGNAL_STRENGTH true

// ==================== Debug Configuration ====================
#define DEBUG_SERIAL true
#define SERIAL_BAUD 115200

#endif

