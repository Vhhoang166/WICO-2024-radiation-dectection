// ==================== Configuration ====================
const UPDATE_INTERVAL = 5000; // 5 seconds
const CHART_UPDATE_INTERVAL = 30000; // 30 seconds
const ALERTS_UPDATE_INTERVAL = 10000; // 10 seconds

// Safety thresholds (μSv/h)
const SAFE_THRESHOLD = 0.5;
const WARNING_THRESHOLD = 1.0;
const DANGER_THRESHOLD = 2.0;

// ==================== DOM Elements ====================
const deviceSelect = document.getElementById('device-select');
const refreshDevicesBtn = document.getElementById('refresh-devices');
const singleDeviceView = document.getElementById('single-device-view');
const multiDeviceView = document.getElementById('multi-device-view');
const devicesGrid = document.getElementById('devices-grid');

// Single device elements
const dosageElement = document.getElementById('dosage');
const cpmElement = document.getElementById('cpm');
const deviceIdElement = document.getElementById('device-id');
const locationElement = document.getElementById('location');
const timestampElement = document.getElementById('timestamp');
const statusDot = document.getElementById('status-dot');
const statusText = document.getElementById('status-text');
const alertsList = document.getElementById('alerts-list');

// Charts
let trendChart = null;
let comparisonChart = null;

// ==================== Utility Functions ====================

function formatTimestamp(timestamp) {
    if (!timestamp) return '--';
    const date = new Date(timestamp);
    return date.toLocaleString();
}

function getSafetyLevel(dosage) {
    if (dosage >= DANGER_THRESHOLD) return 'danger';
    if (dosage >= WARNING_THRESHOLD) return 'warning';
    return 'safe';
}

function getSafetyColor(level) {
    switch(level) {
        case 'danger': return '#ff6b6b';
        case 'warning': return '#ffd43b';
        default: return '#51cf66';
    }
}

// ==================== Device Management ====================

async function loadDevices() {
    try {
        const response = await fetch('/api/devices');
        if (!response.ok) throw new Error('Failed to load devices');
        
        const devices = await response.json();
        
        // Update device selector
        deviceSelect.innerHTML = '<option value="all">All Devices</option>';
        devices.forEach(device => {
            const option = document.createElement('option');
            option.value = device.deviceId;
            option.textContent = `${device.name} - ${device.location.name} (${device.status})`;
            deviceSelect.appendChild(option);
        });
        
        return devices;
    } catch (error) {
        console.error('Error loading devices:', error);
        statusText.textContent = 'Error loading devices';
        return [];
    }
}

// ==================== Single Device Display ====================

function updateSingleDeviceDashboard(reading) {
    if (!reading) {
        dosageElement.textContent = 'No data';
        return;
    }
    
    const dosage = reading.dosage || 0;
    const cpm = reading.cpm || 0;
    const device = reading.deviceId || {};
    const timestamp = reading.timestamp || Date.now();
    
    // Update dosage with color coding
    dosageElement.textContent = dosage.toFixed(3);
    const safetyLevel = getSafetyLevel(dosage);
    dosageElement.className = 'dosage-display dosage-' + safetyLevel;
    
    // Update other stats
    cpmElement.textContent = cpm.toFixed(0);
    deviceIdElement.textContent = device.deviceId || 'Unknown';
    locationElement.textContent = reading.location || device.location?.name || 'Unknown';
    timestampElement.textContent = formatTimestamp(timestamp);
    
    // Update status
    statusDot.classList.add('connected');
    statusText.textContent = 'Connected';
}

async function loadSingleDeviceData(deviceId) {
    try {
        const response = await fetch(`/api/radiation/device/${deviceId}/latest`);
        if (!response.ok) throw new Error('Failed to load data');
        
        const reading = await response.json();
        updateSingleDeviceDashboard(reading);
        
        // Update chart
        await updateTrendChart(deviceId);
        
        return reading;
    } catch (error) {
        console.error('Error loading device data:', error);
        dosageElement.textContent = 'Error';
        statusDot.classList.remove('connected');
        statusText.textContent = 'Connection Error';
        return null;
    }
}

// ==================== Multi-Device Display ====================

function createDeviceCard(deviceData) {
    const { device, reading } = deviceData;
    if (!reading) return null;
    
    const safetyLevel = getSafetyLevel(reading.dosage);
    const safetyColor = getSafetyColor(safetyLevel);
    
    const card = document.createElement('div');
    card.className = 'device-card';
    card.style.borderLeft = `4px solid ${safetyColor}`;
    
    card.innerHTML = `
        <div class="device-card-header">
            <h3>${device.name || device.deviceId}</h3>
            <span class="device-status ${device.status}">${device.status}</span>
        </div>
        <div class="device-card-body">
            <div class="device-dosage dosage-${safetyLevel}">
                ${reading.dosage.toFixed(3)} μSv/h
            </div>
            <div class="device-stats">
                <div class="device-stat">
                    <span class="stat-label">CPM:</span>
                    <span class="stat-value">${reading.cpm.toFixed(0)}</span>
                </div>
                <div class="device-stat">
                    <span class="stat-label">Location:</span>
                    <span class="stat-value">${reading.location || device.location?.name || 'Unknown'}</span>
                </div>
                <div class="device-stat">
                    <span class="stat-label">Last Update:</span>
                    <span class="stat-value">${formatTimestamp(reading.timestamp)}</span>
                </div>
            </div>
        </div>
    `;
    
    return card;
}

function updateMultiDeviceDashboard(devicesData) {
    devicesGrid.innerHTML = '';
    
    if (devicesData.length === 0) {
        devicesGrid.innerHTML = '<p class="no-devices">No devices online</p>';
        return;
    }
    
    devicesData.forEach(deviceData => {
        const card = createDeviceCard(deviceData);
        if (card) {
            devicesGrid.appendChild(card);
        }
    });
}

async function loadMultiDeviceData() {
    try {
        const response = await fetch('/api/radiation/all');
        if (!response.ok) throw new Error('Failed to load data');
        
        const devicesData = await response.json();
        updateMultiDeviceDashboard(devicesData);
        
        // Update comparison chart
        await updateComparisonChart(devicesData);
        
        statusDot.classList.add('connected');
        statusText.textContent = `${devicesData.length} device(s) online`;
        
        return devicesData;
    } catch (error) {
        console.error('Error loading multi-device data:', error);
        devicesGrid.innerHTML = '<p class="error">Error loading devices</p>';
        statusDot.classList.remove('connected');
        statusText.textContent = 'Connection Error';
        return [];
    }
}

// ==================== Charts ====================

function initCharts() {
    // Trend Chart
    const trendCtx = document.getElementById('trendChart');
    trendChart = new Chart(trendCtx, {
        type: 'line',
        data: {
            labels: [],
            datasets: [{
                label: 'Radiation (μSv/h)',
                data: [],
                borderColor: 'rgb(75, 192, 192)',
                backgroundColor: 'rgba(75, 192, 192, 0.2)',
                tension: 0.1,
                fill: true
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            scales: {
                y: {
                    beginAtZero: true,
                    title: {
                        display: true,
                        text: 'μSv/h'
                    }
                },
                x: {
                    title: {
                        display: true,
                        text: 'Time'
                    }
                }
            },
            plugins: {
                legend: {
                    display: true
                }
            }
        }
    });
    
    // Comparison Chart
    const compCtx = document.getElementById('comparisonChart');
    comparisonChart = new Chart(compCtx, {
        type: 'bar',
        data: {
            labels: [],
            datasets: [{
                label: 'Current Reading (μSv/h)',
                data: [],
                backgroundColor: []
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            scales: {
                y: {
                    beginAtZero: true,
                    title: {
                        display: true,
                        text: 'μSv/h'
                    }
                }
            },
            plugins: {
                legend: {
                    display: false
                }
            }
        }
    });
}

async function updateTrendChart(deviceId) {
    if (!trendChart || !deviceId) return;
    
    try {
        const response = await fetch(`/api/radiation/device/${deviceId}/history?hours=24&limit=100`);
        if (!response.ok) return;
        
        const history = await response.json();
        
        trendChart.data.labels = history.map(r => 
            new Date(r.timestamp).toLocaleTimeString()
        );
        trendChart.data.datasets[0].data = history.map(r => r.dosage);
        trendChart.update('none');
    } catch (error) {
        console.error('Error updating trend chart:', error);
    }
}

async function updateComparisonChart(devicesData) {
    if (!comparisonChart) return;
    
    const labels = [];
    const data = [];
    const colors = [];
    
    devicesData.forEach(deviceData => {
        if (deviceData.reading) {
            const device = deviceData.device;
            const reading = deviceData.reading;
            labels.push(device.name || device.deviceId);
            data.push(reading.dosage);
            colors.push(getSafetyColor(getSafetyLevel(reading.dosage)));
        }
    });
    
    comparisonChart.data.labels = labels;
    comparisonChart.data.datasets[0].data = data;
    comparisonChart.data.datasets[0].backgroundColor = colors;
    comparisonChart.update('none');
}

// ==================== Alerts ====================

async function loadAlerts() {
    try {
        const response = await fetch('/api/alerts?hours=24');
        if (!response.ok) return;
        
        const alerts = await response.json();
        
        if (alerts.length === 0) {
            alertsList.innerHTML = '<p class="no-alerts">No active alerts</p>';
            return;
        }
        
        alertsList.innerHTML = alerts.map(alert => {
            const device = alert.deviceId || {};
            const level = alert.alertLevel;
            const color = getSafetyColor(level);
            
            return `
                <div class="alert-item alert-${level}" style="border-left-color: ${color}">
                    <div class="alert-header">
                        <strong>${device.name || device.deviceId || 'Unknown Device'}</strong>
                        <span class="alert-level">${level.toUpperCase()}</span>
                    </div>
                    <div class="alert-body">
                        <div class="alert-dosage">${alert.dosage.toFixed(3)} μSv/h</div>
                        <div class="alert-location">📍 ${alert.location}</div>
                        <div class="alert-time">🕐 ${formatTimestamp(alert.timestamp)}</div>
                    </div>
                </div>
            `;
        }).join('');
    } catch (error) {
        console.error('Error loading alerts:', error);
    }
}

// ==================== Main Data Loading ====================

async function loadData() {
    const selectedDevice = deviceSelect.value;
    
    if (selectedDevice === 'all') {
        singleDeviceView.style.display = 'none';
        multiDeviceView.style.display = 'block';
        await loadMultiDeviceData();
    } else {
        singleDeviceView.style.display = 'block';
        multiDeviceView.style.display = 'none';
        await loadSingleDeviceData(selectedDevice);
    }
}

// ==================== Event Listeners ====================

deviceSelect.addEventListener('change', loadData);
refreshDevicesBtn.addEventListener('click', async () => {
    await loadDevices();
    await loadData();
});

// Network status
window.addEventListener('online', () => {
    console.log('Network connection restored');
    loadData();
});

window.addEventListener('offline', () => {
    console.log('Network connection lost');
    statusText.textContent = 'Offline';
    statusDot.classList.remove('connected');
});

// ==================== Initialize ====================

async function init() {
    // Initialize charts
    initCharts();
    
    // Load devices and data
    await loadDevices();
    await loadData();
    
    // Set up intervals
    setInterval(loadData, UPDATE_INTERVAL);
    setInterval(loadAlerts, ALERTS_UPDATE_INTERVAL);
    setInterval(loadDevices, 60000); // Refresh device list every minute
    
    // Load alerts immediately
    await loadAlerts();
}

// Start when page loads
init();
