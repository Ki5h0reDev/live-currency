/**
 * WeatherSphere App Logic
 */

// ==========================================
// 1. Constants & Mappings
// ==========================================
const GEO_API = "https://geocoding-api.open-meteo.com/v1/search";
const WEATHER_API = "https://api.open-meteo.com/v1/forecast";

// WMO Weather interpretation codes
function getWeatherMeta(code, isDay = 1) {
    const meta = {
        0: { desc: "Clear sky", icon: isDay ? "☀️" : "✨", theme: isDay ? "bg-sunny" : "bg-night" },
        1: { desc: "Mainly clear", icon: isDay ? "🌤️" : "✨", theme: isDay ? "bg-sunny" : "bg-night" },
        2: { desc: "Partly cloudy", icon: isDay ? "⛅" : "☁️", theme: "bg-cloudy" },
        3: { desc: "Overcast", icon: "☁️", theme: "bg-cloudy" },
        45: { desc: "Fog", icon: "🌫", theme: "bg-cloudy" },
        48: { desc: "Depositing rime fog", icon: "🌫", theme: "bg-cloudy" },
        51: { desc: "Light Drizzle", icon: "🌧", theme: "bg-rainy" },
        53: { desc: "Moderate Drizzle", icon: "🌧", theme: "bg-rainy" },
        55: { desc: "Dense Drizzle", icon: "🌧", theme: "bg-rainy" },
        56: { desc: "Light Freezing Drizzle", icon: "🌧", theme: "bg-rainy" },
        57: { desc: "Dense Freezing Drizzle", icon: "🌧", theme: "bg-rainy" },
        61: { desc: "Slight Rain", icon: "🌧", theme: "bg-rainy" },
        63: { desc: "Moderate Rain", icon: "🌧", theme: "bg-rainy" },
        65: { desc: "Heavy Rain", icon: "🌧", theme: "bg-rainy" },
        66: { desc: "Light Freezing Rain", icon: "🌧", theme: "bg-rainy" },
        67: { desc: "Heavy Freezing Rain", icon: "🌧", theme: "bg-rainy" },
        71: { desc: "Slight Snow Fall", icon: "❄️", theme: "bg-snow" },
        73: { desc: "Moderate Snow Fall", icon: "❄️", theme: "bg-snow" },
        75: { desc: "Heavy Snow Fall", icon: "❄️", theme: "bg-snow" },
        77: { desc: "Snow grains", icon: "❄️", theme: "bg-snow" },
        80: { desc: "Slight Rain showers", icon: "🌦", theme: "bg-rainy" },
        81: { desc: "Moderate Rain showers", icon: "🌧", theme: "bg-rainy" },
        82: { desc: "Violent Rain showers", icon: "🌧", theme: "bg-rainy" },
        85: { desc: "Slight Snow showers", icon: "❄️", theme: "bg-snow" },
        86: { desc: "Heavy Snow showers", icon: "❄️", theme: "bg-snow" },
        95: { desc: "Thunderstorm", icon: "⛈", theme: "bg-rainy" },
        96: { desc: "Thunderstorm with Hail", icon: "⛈", theme: "bg-rainy" },
        99: { desc: "Thunderstorm with Heavy Hail", icon: "⛈", theme: "bg-rainy" }
    };
    return meta[code] || { desc: "Unknown", icon: "☁️", theme: "bg-cloudy" };
}

// Formatters
const pDate = (val) => new Date(val);
const formatTime = (isoString) => {
    return pDate(isoString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};
const getDayName = (isoString) => {
    const d = pDate(isoString);
    if(d.toDateString() === new Date().toDateString()) return "Today";
    return d.toLocaleDateString('en-US', { weekday: 'long' });
};

// ==========================================
// 2. DOM Elements
// ==========================================
const els = {
    themeBtn: document.getElementById('theme-toggle'),
    body: document.body,
    
    searchInput: document.getElementById('search-input'),
    searchDropdown: document.getElementById('search-dropdown'),
    searchResults: document.getElementById('search-results'),
    locationBtn: document.getElementById('location-btn'),
    
    // States
    welcomeState: document.getElementById('welcome-state'),
    loadingState: document.getElementById('loading-state'),
    dashboard: document.getElementById('weather-dashboard'),
    
    // Current Weather
    cwCity: document.getElementById('cw-city'),
    cwCountry: document.getElementById('cw-country'),
    cwFlag: document.getElementById('cw-flag'),
    cwDatetime: document.getElementById('cw-datetime'),
    cwTemp: document.getElementById('cw-temp'),
    cwFeelsLike: document.getElementById('cw-feels-like'),
    cwIcon: document.getElementById('cw-icon'),
    cwCondition: document.getElementById('cw-condition'),
    
    // Details
    dtHumidity: document.getElementById('dt-humidity'),
    dtWind: document.getElementById('dt-wind'),
    dtPressure: document.getElementById('dt-pressure'),
    dtSun: document.getElementById('dt-sun'),
    
    // Forecasts
    hourlySlider: document.getElementById('hourly-slider'),
    dailyList: document.getElementById('daily-list'),

    // History
    historyChips: document.getElementById('history-chips')
};

// State
let debounceTimer;

// ==========================================
// 3. Initialization & Event Listeners
// ==========================================
function init() {
    initTheme();
    loadHistoryCards();

    // Autocomplete Input
    els.searchInput.addEventListener('input', (e) => {
        clearTimeout(debounceTimer);
        const query = e.target.value.trim();
        
        if (query.length < 2) {
            els.searchDropdown.classList.add('hidden');
            return;
        }

        debounceTimer = setTimeout(() => {
            fetchLocations(query);
        }, 400);
    });

    // Close Dropdown on click outside
    document.addEventListener('click', (e) => {
        if(!els.searchInput.contains(e.target) && !els.searchDropdown.contains(e.target)) {
            els.searchDropdown.classList.add('hidden');
        }
    });

    // Geolocation
    els.locationBtn.addEventListener('click', () => {
        if(navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (pos) => fetchWeatherByCoords(pos.coords.latitude, pos.coords.longitude, "Your Location", "Local", ""),
                (err) => alert("Location access denied or unavailable.")
            );
        } else {
            alert("Geolocation is not supported by this browser.");
        }
    });
}

// ==========================================
// 4. Searching & Autocomplete (Geocoding API)
// ==========================================
async function fetchLocations(query) {
    try {
        const response = await fetch(`${GEO_API}?name=${encodeURIComponent(query)}&count=5&language=en&format=json`);
        const data = await response.json();
        
        if (data.results && data.results.length > 0) {
            renderSuggestions(data.results);
        } else {
            els.searchResults.innerHTML = `<li class="suggestion-item text-muted">No locations found</li>`;
            els.searchDropdown.classList.remove('hidden');
        }
    } catch (e) {
        console.error("Geocoding failed", e);
    }
}

function renderSuggestions(results) {
    els.searchResults.innerHTML = '';
    
    results.forEach(loc => {
        const li = document.createElement('li');
        li.className = 'suggestion-item';
        
        const cc = loc.country_code ? loc.country_code.toLowerCase() : '';
        const flagHTML = cc ? `<img src="https://flagcdn.com/w20/${cc}.png" class="sug-flag" alt="${loc.country_code}">` : '';
        const admin1 = loc.admin1 ? `, ${loc.admin1}` : '';
        
        li.innerHTML = `
            <div class="sug-main">
                ${flagHTML}
                <span class="sug-city">${loc.name}</span>
                <span class="sug-country">${loc.country || ''}${admin1}</span>
            </div>
            <span class="sug-type">${loc.feature_code && loc.feature_code.startsWith('PCL') ? 'Country' : 'City'}</span>
        `;
        
        li.addEventListener('click', () => {
            els.searchInput.value = '';
            els.searchDropdown.classList.add('hidden');
            fetchWeatherByCoords(loc.latitude, loc.longitude, loc.name, loc.country, cc);
            saveToHistory(loc);
        });
        
        els.searchResults.appendChild(li);
    });
    
    els.searchDropdown.classList.remove('hidden');
}

// ==========================================
// 5. Fetching Weather Data
// ==========================================
async function fetchWeatherByCoords(lat, lon, cityName, countryName, countryCode) {
    // UI State management
    els.welcomeState.classList.add('hidden');
    els.dashboard.classList.add('hidden');
    els.loadingState.classList.remove('hidden');

    const params = new URLSearchParams({
        latitude: lat,
        longitude: lon,
        current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,surface_pressure,wind_speed_10m",
        hourly: "temperature_2m,weather_code",
        daily: "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset",
        timezone: "auto"
    });

    try {
        const res = await fetch(`${WEATHER_API}?${params.toString()}`);
        if(!res.ok) throw new Error("Weather fetch failed");
        const data = await res.json();
        
        // Pass info to Update UI
        updateWeatherUI(data, cityName, countryName, countryCode);

        // Transition views
        els.loadingState.classList.add('hidden');
        els.dashboard.classList.remove('hidden');

    } catch (e) {
        console.error(e);
        els.loadingState.innerHTML = `<p style="color:red">Failed to fetch weather data. Please try again.</p>`;
        setTimeout(() => {
            els.loadingState.classList.add('hidden');
            if(els.cwCity.textContent === "London" && els.dashboard.classList.contains('hidden')) {
                els.welcomeState.classList.remove('hidden'); // fallback to welcome
            } else {
                els.dashboard.classList.remove('hidden'); // Re-show old data
            }
        }, 2000);
    }
}

// ==========================================
// 6. Update UI
// ==========================================
function updateWeatherUI(data, city, country, cc) {
    const cur = data.current;
    if(!cur) return;
    
    const meta = getWeatherMeta(cur.weather_code, cur.is_day);

    // Dynamic Theme Update
    els.body.className = `bg-default ${meta.theme}`;

    // Header updates
    els.cwCity.textContent = city;
    els.cwCountry.textContent = country || 'Global';
    if(cc) {
        els.cwFlag.style.display = 'inline-block';
        els.cwFlag.src = `https://flagcdn.com/w40/${cc}.png`;
    } else {
        els.cwFlag.style.display = 'none';
    }
    
    // Using current time string
    els.cwDatetime.textContent = pDate(cur.time).toLocaleDateString('en-US', {weekday:'long', hour:'numeric', minute:'numeric'});

    // Temp & Condition
    els.cwTemp.textContent = `${Math.round(cur.temperature_2m)}°`;
    els.cwFeelsLike.textContent = `${Math.round(cur.apparent_temperature)}°`;
    els.cwIcon.textContent = meta.icon;
    els.cwCondition.textContent = meta.desc;

    // Grid Details
    els.dtHumidity.textContent = `${cur.relative_humidity_2m}%`;
    els.dtWind.textContent = `${cur.wind_speed_10m} km/h`;
    els.dtPressure.textContent = `${cur.surface_pressure} hPa`;
    
    // Sun logic (from daily[0])
    if(data.daily && data.daily.sunrise.length > 0) {
        const sr = formatTime(data.daily.sunrise[0]);
        const ss = formatTime(data.daily.sunset[0]);
        els.dtSun.textContent = `${sr} & ${ss}`;
    }

    // Render Arrays
    renderHourlySlider(data.hourly, cur.time, data.current.is_day);
    renderDailyList(data.daily);
}

function renderHourlySlider(hourly, currentTimeStr, currentIsDay) {
    els.hourlySlider.innerHTML = '';
    if(!hourly) return;

    // Find starting index closest to current time
    const ct = new Date(currentTimeStr).getTime();
    let startIndex = 0;
    
    for(let i=0; i<hourly.time.length; i++){
        if(new Date(hourly.time[i]).getTime() >= ct) {
            startIndex = i;
            break;
        }
    }

    // Render next 24 blocks
    for(let i = startIndex; i < startIndex + 24; i++) {
        if(i >= hourly.time.length) break;
        
        // rudimentary day/night check for icons based on hour
        const hr = new Date(hourly.time[i]).getHours();
        const isD = (hr > 6 && hr < 19) ? 1 : 0;
        const meta = getWeatherMeta(hourly.weather_code[i], isD);
        
        const card = document.createElement('div');
        card.className = 'hour-card';
        card.innerHTML = `
            <span class="hour-time">${i === startIndex ? 'Now' : hr + ':00'}</span>
            <span class="hour-icon">${meta.icon}</span>
            <span class="hour-temp">${Math.round(hourly.temperature_2m[i])}°</span>
        `;
        els.hourlySlider.appendChild(card);
    }
}

function renderDailyList(daily) {
    els.dailyList.innerHTML = '';
    if(!daily) return;

    for(let i = 0; i < Math.min(daily.time.length, 7); i++) {
        const meta = getWeatherMeta(daily.weather_code[i], 1); // assume day for daily summary
        const row = document.createElement('div');
        row.className = 'daily-row';
        row.innerHTML = `
            <span class="day-name">${getDayName(daily.time[i])}</span>
            <div class="day-conditions">
                <span class="hour-icon" style="font-size: 1.5rem;">${meta.icon}</span>
                <span>${meta.desc}</span>
            </div>
            <div class="day-temps">
                <span class="temp-min">${Math.round(daily.temperature_2m_min[i])}°</span>
                <span class="temp-max">${Math.round(daily.temperature_2m_max[i])}°</span>
            </div>
        `;
        els.dailyList.appendChild(row);
    }
}

// ==========================================
// 7. Search History (Local Storage)
// ==========================================
function saveToHistory(loc) {
    let hist = JSON.parse(localStorage.getItem('weather_history')) || [];
    
    // Prevent strict duplicates
    hist = hist.filter(h => h.name !== loc.name);
    
    hist.unshift({
        name: loc.name,
        country: loc.country,
        cc: loc.country_code ? loc.country_code.toLowerCase() : '',
        lat: loc.latitude,
        lon: loc.longitude
    });
    
    if(hist.length > 6) hist.pop();
    
    localStorage.setItem('weather_history', JSON.stringify(hist));
    loadHistoryCards();
}

function loadHistoryCards() {
    const hist = JSON.parse(localStorage.getItem('weather_history')) || [];
    els.historyChips.innerHTML = '';
    
    if(hist.length === 0) {
        els.historyChips.innerHTML = `<p class="empty-history text-muted">No recent searches.</p>`;
        return;
    }
    
    hist.forEach(loc => {
        const chip = document.createElement('button');
        chip.className = 'chip';
        // HTML inside chip
        let cHtml = '';
        if(loc.cc) {
            cHtml = `<img src="https://flagcdn.com/w20/${loc.cc}.png" style="width:16px; margin-right:4px; vertical-align:middle; border-radius:2px;">`;
        }
        chip.innerHTML = `${cHtml}${loc.name}, ${loc.country}`;
        
        chip.addEventListener('click', () => {
            fetchWeatherByCoords(loc.lat, loc.lon, loc.name, loc.country, loc.cc);
            window.scrollTo({top: 0, behavior: 'smooth'});
        });
        
        els.historyChips.appendChild(chip);
    });
}

// ==========================================
// 8. Theme logic
// ==========================================
function initTheme() {
    const saved = localStorage.getItem('ws_theme') || 'light';
    const html = document.documentElement;
    const sun = els.themeBtn.querySelector('.icon-sun');
    const moon = els.themeBtn.querySelector('.icon-moon');
    
    html.setAttribute('data-theme', saved);
    if(saved === 'dark') {
        sun.style.display = 'none';
        moon.style.display = 'inline-block';
    }

    els.themeBtn.addEventListener('click', () => {
        const current = html.getAttribute('data-theme');
        const next = current === 'dark' ? 'light' : 'dark';
        
        html.setAttribute('data-theme', next);
        localStorage.setItem('ws_theme', next);
        
        if(next === 'dark') {
            sun.style.display = 'none';
            moon.style.display = 'inline-block';
        } else {
            sun.style.display = 'inline-block';
            moon.style.display = 'none';
        }
    });
}

// Run application
document.addEventListener('DOMContentLoaded', init);
