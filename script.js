/**
 * ConverterPro - Main Javascript Functionality
 * Manages API calls, Dropdown logic, History, and UI Theme.
 */

// ==========================================
// 1. Data Store / Config
// ==========================================
const API_URL = 'https://open.er-api.com/v6/latest/';

// Map of popular currencies with names and symbols to feed our custom dropdowns and insights
const CURRENCIES = {
    "USD": { name: "United States Dollar", symbol: "$" },
    "EUR": { name: "Euro", symbol: "€" },
    "GBP": { name: "British Pound Sterling", symbol: "£" },
    "JPY": { name: "Japanese Yen", symbol: "¥" },
    "AUD": { name: "Australian Dollar", symbol: "$" },
    "CAD": { name: "Canadian Dollar", symbol: "$" },
    "CHF": { name: "Swiss Franc", symbol: "Fr" },
    "CNY": { name: "Chinese Yuan", symbol: "¥" },
    "SEK": { name: "Swedish Krona", symbol: "kr" },
    "NZD": { name: "New Zealand Dollar", symbol: "$" },
    "INR": { name: "Indian Rupee", symbol: "₹" },
    "BRL": { name: "Brazilian Real", symbol: "R$" },
    "ZAR": { name: "South African Rand", symbol: "R" },
    "SGD": { name: "Singapore Dollar", symbol: "$" },
    "AED": { name: "United Arab Emirates Dirham", symbol: "د.إ" },
    "MXN": { name: "Mexican Peso", symbol: "$" },
    "THB": { name: "Thai Baht", symbol: "฿" },
    "KRW": { name: "South Korean Won", symbol: "₩" },
    "NOK": { name: "Norwegian Krone", symbol: "kr" },
    "TRY": { name: "Turkish Lira", symbol: "₺" },
    "RUB": { name: "Russian Ruble", symbol: "₽" }
};

// Global State
let currentRates = {};
let baseCurrency = 'USD';

// ==========================================
// 2. DOM Elements
// ==========================================
const els = {
    themeBtn: document.getElementById('theme-toggle'),
    sunIcon: document.querySelector('.sun-icon'),
    moonIcon: document.querySelector('.moon-icon'),
    
    amountInput: document.getElementById('amount'),
    fromSymbol: document.getElementById('from-symbol'),
    
    fromSelect: document.getElementById('from-select'),
    toSelect: document.getElementById('to-select'),
    
    fromFlag: document.getElementById('from-flag'),
    fromCode: document.getElementById('from-code'),
    toFlag: document.getElementById('to-flag'),
    toCode: document.getElementById('to-code'),
    
    swapBtn: document.getElementById('swap-btn'),
    convertBtn: document.getElementById('convert-btn'),
    
    loader: document.getElementById('rate-loader'),
    liveRateText: document.getElementById('live-rate-text'),
    rateTimeText: document.getElementById('rate-time'),
    
    resultArea: document.getElementById('result-area'),
    resultAmount: document.getElementById('result-amount'),
    resultCurrency: document.getElementById('result-currency'),
    resultEquation: document.getElementById('result-equation'),

    historyList: document.getElementById('history-list'),
    emptyHistory: document.getElementById('empty-history'),
    clearHistoryBtn: document.getElementById('clear-history'),

    // Insight card bindings
    profName: document.getElementById('prof-name'),
    profSymbol: document.getElementById('prof-symbol')
};

// ==========================================
// 3. Initialization
// ==========================================
function init() {
    initTheme();
    generateDropdowns();
    updateFlags();
    fetchRates('USD').then(() => {
        calculateConversion();
    });
    renderHistory();
    setupEventListeners();
}

// ==========================================
// 4. API & Core Logic
// ==========================================
async function fetchRates(base) {
    els.loader.style.display = 'block';
    els.liveRateText.style.display = 'none';

    try {
        const response = await fetch(`${API_URL}${base}`);
        if (!response.ok) throw new Error('API Error');
        const data = await response.json();
        
        currentRates = data.rates;
        baseCurrency = base;
        
        const lastUpdated = new Date(data.time_last_update_utc).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
        els.rateTimeText.textContent = lastUpdated;

    } catch (error) {
        console.error("Failed to fetch rates:", error);
        els.liveRateText.textContent = "Error fetching live rates.";
    } finally {
        els.loader.style.display = 'none';
        els.liveRateText.style.display = 'block';
    }
}

function calculateConversion(saveToHistoryFlag = false) {
    if (!currentRates) return;

    const amount = parseFloat(els.amountInput.value) || 0;
    const fromCode = els.fromCode.textContent;
    const toCode = els.toCode.textContent;

    // The API we fetch is based purely on the `from` code if we fetched it.
    // However, if we only fetch USD base to save requests, we do math math cross-rates.
    // For ultimate accuracy as requested (SaaS grade), we fetch base = `fromCode` whenever it changes.
    // But since we fetched base = fromCode during `selectOption`, currentRates ARE related to fromCode.
    
    const rate = currentRates[toCode];
    if(!rate) {
        els.liveRateText.textContent = "Rate unavailable.";
        return;
    }

    const convertedAmount = (amount * rate).toFixed(2);
    
    // Update live text below inputs
    els.liveRateText.textContent = `1 ${fromCode} = ${rate.toFixed(4)} ${toCode}`;

    if(saveToHistoryFlag) {
        // Show expanding result pane
        els.resultArea.classList.add('active');
        els.resultAmount.textContent = new Intl.NumberFormat('en-US').format(convertedAmount);
        els.resultCurrency.textContent = toCode;
        els.resultEquation.textContent = `${amount} ${fromCode} = ${convertedAmount} ${toCode}`;
        
        // Save to History
        saveHistory(fromCode, toCode, amount, convertedAmount);
    }
}

// ==========================================
// 5. Custom Select / Dropdown Logic
// ==========================================
function getFlagUrl(currencyCode) {
    // EUR -> eu, USD -> us. Standard mapping.
    let isoMap = { "EUR": "eu" }; 
    let c = isoMap[currencyCode] || currencyCode.substring(0, 2).toLowerCase();
    return `https://flagcdn.com/w40/${c}.png`;
}

function generateDropdowns() {
    const fromList = els.fromSelect.querySelector('.options-list');
    const toList = els.toSelect.querySelector('.options-list');
    
    let optionsHTML = '';
    
    Object.keys(CURRENCIES).forEach(code => {
        const flag = getFlagUrl(code);
        const name = CURRENCIES[code].name;
        optionsHTML += `
            <li class="option-item" data-code="${code}" data-name="${name}">
                <img src="${flag}" class="flag-icon" alt="${code}">
                <div class="option-desc">
                    <span class="code-text">${code}</span>
                    <span class="name-text">${name}</span>
                </div>
            </li>
        `;
    });

    fromList.innerHTML = optionsHTML;
    toList.innerHTML = optionsHTML;
}

function closeAllDropdowns() {
    document.querySelectorAll('.custom-select').forEach(el => el.classList.remove('open'));
    document.querySelectorAll('.select-trigger').forEach(el => el.classList.remove('active'));
}

function bindSelectEvents(selectContainer, targetFlag, targetCode, isFromSelect) {
    const trigger = selectContainer.querySelector('.select-trigger');
    const searchInput = selectContainer.querySelector('.search-input');
    const options = selectContainer.querySelectorAll('.option-item');

    trigger.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = selectContainer.classList.contains('open');
        closeAllDropdowns();
        if (!isOpen) {
            selectContainer.classList.add('open');
            trigger.classList.add('active');
            searchInput.value = ''; // Reset search
            searchInput.focus();
            filterOptions(options, '');
        }
    });

    searchInput.addEventListener('input', (e) => {
        filterOptions(options, e.target.value.toLowerCase());
    });

    options.forEach(opt => {
        opt.addEventListener('click', async (e) => {
            e.stopPropagation();
            const code = opt.getAttribute('data-code');
            targetCode.textContent = code;
            
            updateFlags();
            closeAllDropdowns();
            
            if (isFromSelect) {
                // Update symbol in amount input
                els.fromSymbol.textContent = CURRENCIES[code].symbol || '';
                // Update insights profile card
                els.profName.textContent = CURRENCIES[code].name;
                els.profSymbol.textContent = CURRENCIES[code].symbol;
                
                // Fetch fresh base rates
                await fetchRates(code);
            }
            
            // Auto convert
            calculateConversion();
        });
    });
}

function filterOptions(options, term) {
    options.forEach(opt => {
        const text = opt.textContent.toLowerCase();
        opt.style.display = text.includes(term) ? 'flex' : 'none';
    });
}

function updateFlags() {
    els.fromFlag.src = getFlagUrl(els.fromCode.textContent);
    els.toFlag.src = getFlagUrl(els.toCode.textContent);
}

// ==========================================
// 6. History Logic
// ==========================================
function getHistory() {
    const h = localStorage.getItem('conv_history');
    return h ? JSON.parse(h) : [];
}

function saveHistory(from, to, amount, result) {
    let history = getHistory();
    const entry = {
        id: Date.now(),
        date: new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),
        from, to, amount, result
    };
    
    history.unshift(entry);
    if(history.length > 5) history.pop(); // Keep short
    
    localStorage.setItem('conv_history', JSON.stringify(history));
    renderHistory();
}

function renderHistory() {
    const history = getHistory();
    // clear prior history items keeping empty div structure safely
    document.querySelectorAll('.history-item').forEach(el => el.remove());
    
    if (history.length === 0) {
        els.emptyHistory.style.display = 'block';
        return;
    }
    
    els.emptyHistory.style.display = 'none';
    
    history.forEach(item => {
        const div = document.createElement('div');
        div.className = 'history-item fade-in-up';
        div.innerHTML = `
            <div class="hist-route">
                <img src="${getFlagUrl(item.from)}" class="flag-icon" style="width:24px;height:18px">
                <span>${item.from}</span>
                <span class="hist-arrow">→</span>
                <img src="${getFlagUrl(item.to)}" class="flag-icon" style="width:24px;height:18px">
                <span>${item.to}</span>
            </div>
            <div class="hist-details">
                <span class="hist-amount">${new Intl.NumberFormat('en-US').format(item.amount)} = ${new Intl.NumberFormat('en-US').format(item.result)}</span>
                <span class="hist-date">${item.date}</span>
            </div>
        `;
        els.historyList.appendChild(div);
    });
}

// ==========================================
// 7. Event Listeners & Theming
// ==========================================
function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    toggleIcons(savedTheme);
}

function toggleIcons(theme) {
    if(theme === 'dark') {
        els.moonIcon.style.display = 'none';
        els.sunIcon.style.display = 'block';
    } else {
        els.moonIcon.style.display = 'block';
        els.sunIcon.style.display = 'none';
    }
}

function setupEventListeners() {
    // Theme toggle
    els.themeBtn.addEventListener('click', () => {
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        const newTheme = isDark ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
        toggleIcons(newTheme);
    });

    // Close Dropdowns on outside click
    document.addEventListener('click', closeAllDropdowns);

    // Setup Custom Selects
    bindSelectEvents(els.fromSelect, els.fromFlag, els.fromCode, true);
    bindSelectEvents(els.toSelect, els.toFlag, els.toCode, false);

    // Amount Input change (Auto-calculate background, don't expand UI unless convert pressed)
    els.amountInput.addEventListener('input', () => {
        // Reset Result Box if user starts typing a new value manually to avoid confusion
        els.resultArea.classList.remove('active');
        calculateConversion(false);
    });

    // Convert Button Click
    els.convertBtn.addEventListener('click', () => {
        calculateConversion(true);
    });

    // Swap Button Hover & Click
    els.swapBtn.addEventListener('click', async () => {
        const tempCode = els.fromCode.textContent;
        els.fromCode.textContent = els.toCode.textContent;
        els.toCode.textContent = tempCode;
        
        updateFlags();
        
        // Update Symbol
        els.fromSymbol.textContent = CURRENCIES[els.fromCode.textContent].symbol || '';
        
        // Fetch new base since we swapped
        await fetchRates(els.fromCode.textContent);
        calculateConversion(false); // Update rates but dont trigger history yet
        
        els.resultArea.classList.remove('active'); // Hide result area until converted again
    });

    // Clear history
    els.clearHistoryBtn.addEventListener('click', () => {
        localStorage.removeItem('conv_history');
        renderHistory();
    });
}

// Start App
document.addEventListener('DOMContentLoaded', init);
