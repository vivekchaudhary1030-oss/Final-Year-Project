document.addEventListener("DOMContentLoaded", function() {
    loadMarketOverview();
    loadTopMovers();
    setupTableSearch();
});

// The 4 top cards on the dashboard
const marketSymbols = [
    { id: 'nifty', symbol: '^NSEI' },
    { id: 'sensex', symbol: '^BSESN' },
    { id: 'reliance', symbol: 'RELIANCE.NS' },
    { id: 'hdfc', symbol: 'HDFCBANK.NS' }
];

async function loadMarketOverview() {
    for (let item of marketSymbols) {
        try {
            // 1. Fetch Price Stats
            const statRes = await fetch(`/api/stock-detail/${item.symbol}`);
            const statData = await statRes.json();
            
            if(!statData.error) {
                document.getElementById(`${item.id}Price`).innerText = `₹${statData.price.toFixed(2)}`;
                const changeElem = document.getElementById(`${item.id}Change`);
                const sign = statData.change >= 0 ? '+' : '';
                changeElem.innerText = `${sign}${statData.change_percent.toFixed(2)}%`;
                changeElem.className = `stat-change ${statData.change >= 0 ? 'text-green' : 'text-red'}`;
            }

            // 2. Fetch Chart Data (TradingView Format)
            const chartRes = await fetch(`/api/chart/${item.symbol}?period=1mo`);
            const chartData = await chartRes.json();
            
            // 3. MAP THE NEW DATA FORMAT BACK TO CHART.JS ARRAYS
            const dates = chartData.map(d => d.time);
            const prices = chartData.map(d => d.value);

            // 4. Render Chart.js Mini-Chart
            renderMiniChart(`${item.id}Chart`, dates, prices);

        } catch (err) {
            console.error(`Error loading ${item.symbol}:`, err);
        }
    }
}

function renderMiniChart(canvasId, dates, prices) {
    const canvas = document.getElementById(canvasId);
    if(!canvas) return;
    
    const ctx = canvas.getContext('2d');
    
    // Determine color based on 1-month performance
    const isPositive = prices[prices.length - 1] >= prices[0];
    const color = isPositive ? '#00ff88' : '#ff3b5c';

    // Draw the sparkline using Chart.js
    new Chart(ctx, {
        type: 'line',
        data: {
            labels: dates,
            datasets: [{
                data: prices,
                borderColor: color,
                borderWidth: 2,
                pointRadius: 0,
                tension: 0.3
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false }, tooltip: { enabled: false } },
            scales: { x: { display: false }, y: { display: false } },
            layout: { padding: 5 }
        }
    });
}

// Populate the Top Market Movers Table
const topMovers = ["TCS.NS", "INFY.NS", "SBIN.NS", "ICICIBANK.NS", "ITC.NS", "BHARTIARTL.NS"];

async function loadTopMovers() {
    const tbody = document.getElementById('marketTableBody');
    tbody.innerHTML = ''; 

    for (let symbol of topMovers) {
        try {
            const res = await fetch(`/api/stock-detail/${symbol}`);
            const data = await res.json();

            if (data.error) continue;

            const sign = data.change >= 0 ? '+' : '';
            const colorClass = data.change >= 0 ? 'text-green' : 'text-red';
            
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>
                    <div style="display:flex; align-items:center; gap:10px;">
                        <strong>${data.name}</strong>
                        <span class="badge default" style="font-size:10px;">${data.symbol}</span>
                    </div>
                </td>
                <td>₹${data.price.toFixed(2)}</td>
                <td class="${colorClass}">${sign}${data.change.toFixed(2)}</td>
                <td class="${colorClass}">${sign}${data.change_percent.toFixed(2)}%</td>
                <td>${formatVolume(data.volume)}</td>
                <td><a href="/stock-detail/${data.symbol}" class="btn-trade">Trade</a></td>
            `;
            tbody.appendChild(tr);
        } catch (err) {
            console.error("Error loading mover:", err);
        }
    }
}

// Simple Volume Formatter for the table
function formatVolume(num) {
    if(!num || num === 'N/A' || isNaN(num)) return num;
    if(num >= 1e7) return (num/1e7).toFixed(2) + ' Cr'; 
    if(num >= 1e5) return (num/1e5).toFixed(2) + ' L';
    return num.toLocaleString();
}

// Local Search Filter for the Table
function setupTableSearch() {
    const searchInput = document.getElementById('tableSearch');
    if(!searchInput) return;

    searchInput.addEventListener('keyup', function() {
        const filter = this.value.toLowerCase();
        const rows = document.querySelectorAll('#marketTableBody tr');

        rows.forEach(row => {
            const text = row.innerText.toLowerCase();
            row.style.display = text.includes(filter) ? '' : 'none';
        });
    });
}