/**
 * STOCKVISION PRO - STOCK DETAIL ENGINE (V5 GHOST MODE)
 */

// Global chart variables
let tvChart = null;
let currentSeries = null;
let currentChartType = 'line'; 
let currentChartData = [];

// 1. THE MAIN BOOTSTRAPPER
document.addEventListener("DOMContentLoaded", function() {
    console.log("Terminal: Initializing Detail Engine for", CURRENT_SYMBOL);

    // Initialize all sections
    initSection("Fundamental Data", () => loadStockData(CURRENT_SYMBOL));
    initSection("Interactive Chart", () => loadChart(CURRENT_SYMBOL, '6mo'));
    initSection("AI Prediction", () => loadPrediction(CURRENT_SYMBOL));
    initSection("Market News", () => loadNews(CURRENT_SYMBOL));

    // Time Period Buttons (1M, 3M, 6M, etc.)
    document.querySelectorAll('[data-period]').forEach(btn => {
        btn.addEventListener('click', function() {
            document.querySelectorAll('[data-period]').forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            loadChart(CURRENT_SYMBOL, this.dataset.period);
        });
    });

    // Chart Type Toggles (Line / Candle)
    const typeLineBtn = document.getElementById('typeLine');
    const typeCandleBtn = document.getElementById('typeCandle');

    if (typeLineBtn && typeCandleBtn) {
        typeLineBtn.addEventListener('click', function() {
            typeCandleBtn.classList.remove('active');
            this.classList.add('active');
            currentChartType = 'line';
            renderTVChart();
        });

        typeCandleBtn.addEventListener('click', function() {
            typeLineBtn.classList.remove('active');
            this.classList.add('active');
            currentChartType = 'candle';
            renderTVChart();
        });
    }
});

// Helper to run functions safely
async function initSection(name, func) {
    try {
        await func();
    } catch (err) {
        console.error(`❌ ${name} failed:`, err);
    }
}

// 2. FUNDAMENTAL DATA LOADER
async function loadStockData(symbol) {
    const res = await fetch(`/api/stock-detail/${symbol}`);
    const data = await res.json();
    if(data.error) throw new Error(data.error);

    const safeFix = (val) => (typeof val === 'number') ? val.toFixed(2) : (val || '--');

    document.getElementById('stockName').innerText = data.name;
    document.getElementById('stockExchange').innerText = data.exchange;
    document.getElementById('livePrice').innerText = `₹${safeFix(data.price)}`;
    
    const changeElem = document.getElementById('priceChange');
    const sign = data.change >= 0 ? '+' : '';
    changeElem.innerText = `${sign}${safeFix(data.change)} (${sign}${safeFix(data.change_percent)}%)`;
    changeElem.className = `price-change ${data.change >= 0 ? 'text-green' : 'text-red'}`;

    // Stats Grid
    setTxt('statPrevClose', `₹${safeFix(data.price - data.change)}`);
    setTxt('statOpen', `₹${safeFix(data.price)}`);
    setTxt('stat52High', `₹${safeFix(data.high_52)}`);
    setTxt('stat52Low', `₹${safeFix(data.low_52)}`);
    setTxt('statMarketCap', formatLarge(data.market_cap));
    setTxt('statVolume', formatLarge(data.volume));
    setTxt('statPE', safeFix(data.pe_ratio));
    setTxt('statEPS', safeFix(data.eps));
    setTxt('compDescription', data.description);

    // Remove skeletons
    document.getElementById('stockHeader').classList.remove('skeleton');
    document.getElementById('statsList').classList.remove('skeleton');
    document.getElementById('companyInfo').classList.remove('skeleton');
}

// 3. CHART DATA LOADER
async function loadChart(symbol, period) {
    const container = document.getElementById('chartContainer');
    container.classList.add('skeleton');
    
    const res = await fetch(`/api/chart/${symbol}?period=${period}`);
    currentChartData = await res.json();
    
    container.classList.remove('skeleton');
    renderTVChart();
}

// 4. TRADINGVIEW RENDERER (V5 Syntax)
function renderTVChart() {
    const container = document.getElementById('chartContainer');
    if (!container) return;

    // Clear previous chart instance
    if (tvChart) {
        tvChart.remove();
        tvChart = null;
    }

    if (typeof LightweightCharts === 'undefined') {
        container.innerHTML = "<p style='color:red; padding:20px;'>Error: TradingView Library missing.</p>";
        return;
    }

    tvChart = LightweightCharts.createChart(container, {
        width: container.clientWidth,
        height: 400,
        layout: { background: { type: 'solid', color: 'transparent' }, textColor: '#8892a4' },
        grid: { vertLines: { color: 'rgba(255, 255, 255, 0.05)' }, horzLines: { color: 'rgba(255, 255, 255, 0.05)' } },
    });

    if (currentChartType === 'candle') {
        // V5 Candlestick Syntax
        currentSeries = tvChart.addSeries(LightweightCharts.CandlestickSeries, {
            upColor: '#00ff88', downColor: '#ff3b5c',
            borderDownColor: '#ff3b5c', borderUpColor: '#00ff88',
            wickDownColor: '#ff3b5c', wickUpColor: '#00ff88',
        });
        currentSeries.setData(currentChartData);
    } else {
        // V5 Area/Line Syntax
        const isPos = currentChartData[currentChartData.length-1].value >= currentChartData[0].value;
        const color = isPos ? '#00ff88' : '#ff3b5c';
        
        currentSeries = tvChart.addSeries(LightweightCharts.AreaSeries, {
            lineColor: color, topColor: `${color}44`, bottomColor: `${color}00`, lineWidth: 2,
        });
        // Line chart needs {time, value}
        const lineData = currentChartData.map(d => ({ time: d.time, value: d.close }));
        currentSeries.setData(lineData);
    }
    
    tvChart.timeScale().fitContent();
}

// 5. AI & NEWS HELPERS
async function loadPrediction(s) { 
    const r = await fetch(`/api/predict/${s}`); 
    const d = await r.json();
    document.getElementById('aiCard').classList.remove('skeleton');
    setTxt('aiRecommendation', d.recommendation);
    setTxt('aiConfidence', d.confidence + '%');
    setTxt('aiTargetPrice', '₹' + d.predicted_prices[6].toFixed(2));
}

async function loadNews(s) {
    const r = await fetch(`/api/news/${s}`); 
    const d = await r.json();
    const list = document.getElementById('newsList');
    list.classList.remove('skeleton');
    list.innerHTML = d.map(n => `<div class='news-item'><a href='${n.link}' target='_blank'>${n.title}</a></div>`).join('');
}

function setTxt(id, val) {
    const el = document.getElementById(id);
    if(el) el.innerText = val || '--';
}

function formatLarge(num) {
    if(!num || num === 'N/A' || isNaN(num)) return '--';
    if(num >= 1e12) return (num/1e12).toFixed(2) + 'T';
    if(num >= 1e9) return (num/1e9).toFixed(2) + 'B';
    if(num >= 1e7) return (num/1e7).toFixed(2) + ' Cr';
    return num.toLocaleString();
}