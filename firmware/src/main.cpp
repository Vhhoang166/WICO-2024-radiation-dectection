#include <Arduino.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include "config.h"

// ==================== Geiger Counter Variables ====================
volatile unsigned long pulseCount = 0;        // Pulse counter (ISR safe)
unsigned long lastCPMTime = 0;                // Last CPM calculation time
float currentCPM = 0.0;                       // Current CPM value
unsigned long lastReadingTime = 0;            // Last reading timestamp

// ==================== WiFi & HTTP Variables ====================
const char* ssid = WIFI_SSID;
const char* password = WIFI_PASSWORD;
const char* serverUrl = SERVER_URL;

// ==================== Device Information ====================
String deviceId;
String deviceLocation = DEVICE_LOCATION;

// ==================== Interrupt Service Routine ====================
// This function is called every time the Geiger counter detects a pulse
void IRAM_ATTR geigerPulse() {
    pulseCount++;
}

// ==================== CPM Calculation ====================
float calculateCPM() {
    unsigned long currentTime = millis();
    unsigned long elapsedTime = currentTime - lastCPMTime;
    
    // Calculate CPM if enough time has passed
    if (elapsedTime >= CPM_WINDOW) {
        // CPM = (pulses counted / time in minutes)
        currentCPM = (pulseCount * 60000.0) / elapsedTime;
        
        // Reset for next calculation
        pulseCount = 0;
        lastCPMTime = currentTime;
        
        if (DEBUG_SERIAL) {
            Serial.print("CPM calculated: ");
            Serial.println(currentCPM);
        }
    }
    
    return currentCPM;
}

// ==================== μSv/h Conversion ====================
float cpmToMicroSievert(float cpm) {
    // Conversion: μSv/h = CPM × Conversion Factor
    // Conversion factor depends on Geiger tube type
    return cpm * CONVERSION_FACTOR;
}

// ==================== Generate Device ID ====================
String generateDeviceId() {
    // Use MAC address to generate unique device ID
    uint64_t chipid = ESP.getEfuseMac();
    char deviceIdStr[20];
    sprintf(deviceIdStr, "ESP32_%04X%04X", 
            (uint16_t)(chipid >> 32), 
            (uint16_t)chipid);
    return String(deviceIdStr);
}

// ==================== Send Data to Server ====================
void sendToServer(float cpm, float dosage) {
    if (WiFi.status() != WL_CONNECTED) {
        if (DEBUG_SERIAL) Serial.println("WiFi not connected, skipping send");
        return;
    }
    
    HTTPClient http;
    http.begin(serverUrl);
    http.addHeader("Content-Type", "application/json");
    http.setTimeout(5000); // 5 second timeout
    
    // Create JSON payload
    StaticJsonDocument<512> doc;
    doc["device_id"] = deviceId;
    doc["cpm"] = cpm;
    doc["dosage"] = dosage;
    doc["timestamp"] = time(nullptr); // Unix timestamp
    doc["location"] = deviceLocation;
    
    // Add optional device health data
    #ifdef REPORT_SIGNAL_STRENGTH
    doc["signal_strength"] = WiFi.RSSI();
    #endif
    
    #ifdef BATTERY_PIN
    int batteryRaw = analogRead(BATTERY_PIN);
    int batteryPercent = map(batteryRaw, 0, 4095, 0, 100);
    doc["battery"] = batteryPercent;
    #endif
    
    String jsonPayload;
    serializeJson(doc, jsonPayload);
    
    if (DEBUG_SERIAL) {
        Serial.print("Sending data: ");
        Serial.println(jsonPayload);
    }
    
    int httpResponseCode = http.POST(jsonPayload);
    
    if (httpResponseCode > 0) {
        if (DEBUG_SERIAL) {
            Serial.print("HTTP Response code: ");
            Serial.println(httpResponseCode);
        }
        
        String response = http.getString();
        if (DEBUG_SERIAL) {
            Serial.print("Server response: ");
            Serial.println(response);
        }
        
        // Parse response for alert level
        StaticJsonDocument<200> responseDoc;
        deserializeJson(responseDoc, response);
        if (responseDoc.containsKey("alertLevel")) {
            String alertLevel = responseDoc["alertLevel"];
            if (alertLevel != "safe") {
                Serial.print("⚠️ ALERT: ");
                Serial.println(alertLevel);
            }
        }
    } else {
        Serial.print("❌ HTTP Error code: ");
        Serial.println(httpResponseCode);
    }
    
    http.end();
}

// ==================== Setup ====================
void setup() {
    // Initialize serial
    Serial.begin(SERIAL_BAUD);
    delay(1000);
    
    Serial.println("\n\n=================================");
    Serial.println("  Radiation Monitoring System");
    Serial.println("=================================\n");
    
    // Generate device ID
    deviceId = generateDeviceId();
    Serial.print("Device ID: ");
    Serial.println(deviceId);
    Serial.print("Location: ");
    Serial.println(deviceLocation);
    Serial.print("Tube Type: ");
    Serial.println(TUBE_TYPE);
    Serial.print("Conversion Factor: ");
    Serial.println(CONVERSION_FACTOR);
    Serial.println();
    
    // Setup Geiger counter interrupt
    pinMode(GEIGER_PIN, INPUT_PULLUP);
    attachInterrupt(digitalPinToInterrupt(GEIGER_PIN), geigerPulse, FALLING);
    Serial.println("✅ Geiger counter interrupt configured");
    
    // Initialize CPM calculation
    lastCPMTime = millis();
    lastReadingTime = millis();
    
    // Connect to WiFi
    Serial.print("Connecting to WiFi: ");
    Serial.println(ssid);
    WiFi.mode(WIFI_STA);
    WiFi.begin(ssid, password);
    
    int attempts = 0;
    while (WiFi.status() != WL_CONNECTED && attempts < 20) {
        delay(500);
        Serial.print(".");
        attempts++;
    }
    Serial.println();
    
    if (WiFi.status() == WL_CONNECTED) {
        Serial.println("✅ WiFi connected!");
        Serial.print("IP address: ");
        Serial.println(WiFi.localIP());
        Serial.print("Signal strength: ");
        Serial.print(WiFi.RSSI());
        Serial.println(" dBm");
    } else {
        Serial.println("❌ WiFi connection failed!");
        Serial.println("Device will continue but cannot send data");
    }
    
    Serial.println("\n✅ System initialized");
    Serial.println("Monitoring radiation levels...\n");
}

// ==================== Main Loop ====================
void loop() {
    unsigned long currentTime = millis();
    
    // Calculate CPM (updates every minute)
    float cpm = calculateCPM();
    
    // Send data at regular intervals
    if (currentTime - lastReadingTime >= SEND_INTERVAL) {
        // Only send if we have valid CPM data
        if (cpm > 0 || (currentTime - lastCPMTime) > CPM_WINDOW) {
            float dosage = cpmToMicroSievert(cpm);
            
            // Display current reading
            Serial.println("--- Reading ---");
            Serial.print("CPM: ");
            Serial.print(cpm, 1);
            Serial.print(" | Dosage: ");
            Serial.print(dosage, 3);
            Serial.println(" μSv/h");
            
            // Determine alert level
            if (dosage >= DANGER_THRESHOLD) {
                Serial.println("🔴 DANGER LEVEL!");
            } else if (dosage >= WARNING_THRESHOLD) {
                Serial.println("🟡 WARNING LEVEL");
            } else {
                Serial.println("🟢 Safe level");
            }
            
            // Send to server
            sendToServer(cpm, dosage);
            
            lastReadingTime = currentTime;
            Serial.println();
        } else {
            if (DEBUG_SERIAL) {
                Serial.println("Waiting for CPM data...");
            }
        }
    }
    
    // Reconnect WiFi if disconnected
    if (WiFi.status() != WL_CONNECTED) {
        Serial.println("WiFi disconnected, attempting reconnect...");
        WiFi.disconnect();
        WiFi.begin(ssid, password);
        delay(2000);
    }
    
    // Small delay to prevent watchdog issues
    delay(100);
}
