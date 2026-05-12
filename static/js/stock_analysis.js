/**
 * STOCKVISION PRO - STOCK ANALYSIS ENGINE (TradingView V5)
 * Purpose: Handles technical charting, AI prediction display, and fundamentals.
 */

 let analysisChart = null;
 let analysisSeries = null;
 let currentSymbol = '^NSEI'; // Default to Nifty 50
 let currentPeriod = '6mo';
 
 document.addEventListener("DOMContentLoaded", function() {
     console.log("Analysis Engine: Booting System...");
     
     // 1. Initial Load
     refreshAnalysis();
 
     // 2. Asset Selector Listener (Dropdown)
     const selector = document.getElementById('assetSelector');
     if (selector) {
         selector.addEventListener('change', function(e) {
             currentSymbol = e.target.value;
             // Update Title UI
             const selectedText = e.target.options[e.target.selectedIndex].text;
             document.getElementById('chartTitle').innerText = selectedText;
             refreshAnalysis();
         });
     }
 
     // 3. Time Filter Listeners (1M, 3M, etc.)
     document.querySelectorAll('.time-btn').forEach(btn => {
         btn.addEventListener('click', function() {
             if (this.dataset.period) {
                 document.querySelectorAll('.time-btn').forEach(b => b.classList.remove('active'));
                 this.classList.add('active');
                 currentPeriod = this.dataset.period;
                 refreshAnalysis();
             }
         });
     });
 });
 
 /**
  * Coordinates the full page update
  */
 async function refreshAnalysis() {
     console.log(`Refreshing Analysis for: ${currentSymbol} (${currentPeriod})`);
     
     // Run both tasks in parallel for speed
     Promise.all([
         loadAnalysisChart(currentSymbol, currentPeriod),
         fetchPredictionAndStats(currentSymbol)
     ]);
 }
 
 /**
  * Loads and renders the TradingView Chart
  */
 async function loadAnalysisChart(symbol, period) {
     const container = document.getElementById('analysisChartContainer');
     if (!container) return;
 
     container.classList.add('skeleton');
 
     try {
         const response = await fetch(`/api/chart/${symbol}?period=${period}`);
         const data = await response.json();
 
         if (!data || data.length === 0) throw new Error("No chart data");
 
         container.innerHTML = ''; // Clear skeleton
         container.classList.remove('skeleton');
 
         // Create Chart Instance
         analysisChart = LightweightCharts.createChart(container, {
             width: container.clientWidth,
             height: 450,
             layout: { 
                 background: { type: 'solid', color: 'transparent' }, 
                 textColor: '#8892a4' 
             },
             grid: { 
                 vertLines: { color: 'rgba(255, 255, 255, 0.05)' }, 
                 horzLines: { color: 'rgba(255, 255, 255, 0.05)' } 
             },
             timeScale: { borderColor: 'rgba(255, 255, 255, 0.1)' },
             rightPriceScale: { borderColor: 'rgba(255, 255, 255, 0.1)' }
         });
 
         // Calculate color based on trend
         const firstPrice = data[0].value;
         const lastPrice = data[data.length - 1].value;
         const color = lastPrice >= firstPrice ? '#00ff88' : '#ff3b5c';
 
         // Add Area Series (V5 Syntax)
         analysisSeries = analysisChart.addSeries(LightweightCharts.AreaSeries, {
             lineColor: color,
             topColor: `${color}44`,
             bottomColor: `${color}00`,
             lineWidth: 2,
         });
 
         // Format data: Backend provides {time, value} which matches TV requirements
         analysisSeries.setData(data);
         analysisChart.timeScale().fitContent();
 
         // Update Live Price display next to the title
         document.getElementById('currentPrice').innerText = `₹${lastPrice.toFixed(2)}`;
 
     } catch (err) {
         console.error("Analysis Chart Failure:", err);
         container.innerHTML = `<div style="padding:40px; color:#ff3b5c; text-align:center;">
             Unable to load chart data for ${symbol}.<br>Market might be closed or API restricted.
         </div>`;
     }
 }
 
 /**
  * Loads AI Predictions and Fundamental Stats
  */
 async function fetchPredictionAndStats(symbol) {
     const aiBox = document.getElementById('aiBox');
     const statsGrid = document.getElementById('statsGrid');
     
     // Show loading state
     if (aiBox) aiBox.classList.add('skeleton');
     if (statsGrid) statsGrid.classList.add('skeleton');
 
     try {
         // Fetch data from our Python endpoints
         const [predRes, statRes] = await Promise.all([
             fetch(`/api/predict/${symbol}`),
             fetch(`/api/stock-detail/${symbol}`)
         ]);
 
         const predData = await predRes.json();
         const statData = await statRes.json();
 
         // Update AI Box
         if (aiBox && !predData.error) {
             aiBox.classList.remove('skeleton');
             aiBox.className = `prediction-box ${predData.recommendation.toLowerCase()}`;
             
             setTxt('aiRec', predData.recommendation);
             setTxt('aiConf', `${predData.confidence}%`);
             
             const target = predData.predicted_prices[predData.predicted_prices.length - 1];
             setTxt('aiTarget', `₹${target.toFixed(2)}`);
             
             const moveElem = document.getElementById('aiMove');
             if (moveElem) {
                 const moveSign = predData.expected_change_pct > 0 ? '+' : '';
                 moveElem.innerText = `${moveSign}${predData.expected_change_pct}%`;
                 moveElem.className = predData.expected_change_pct > 0 ? 'text-green' : 'text-red';
             }
         }
 
         // Update Stats Grid
         if (statsGrid && !statData.error) {
             statsGrid.classList.remove('skeleton');
             setTxt('statMc', formatLarge(statData.market_cap));
             setTxt('statPe', statData.pe_ratio === 'N/A' ? '--' : statData.pe_ratio);
             setTxt('statHigh', `₹${statData.high_52}`);
             setTxt('statLow', `₹${statData.low_52}`);
         }
 
     } catch (err) {
         console.error("Fundamental Data Failure:", err);
     }
 }
 
 /**
  * UI HELPERS
  */
 
 function setTxt(id, val) {
     const el = document.getElementById(id);
     if (el) el.innerText = val || '--';
 }
 
 function formatLarge(num) {
     if (!num || num === 'N/A' || isNaN(num)) return '--';
     if (num >= 1e12) return (num / 1e12).toFixed(2) + 'T';
     if (num >= 1e9) return (num / 1e9).toFixed(2) + 'B';
     if (num >= 1e7) return (num / 1e7).toFixed(2) + ' Cr';
     if (num >= 1e5) return (num / 1e5).toFixed(2) + ' L';
     return num.toLocaleString();
 }
 
 // Handle window resizing
 window.addEventListener('resize', () => {
     if (analysisChart) {
         const container = document.getElementById('analysisChartContainer');
         analysisChart.applyOptions({ width: container.clientWidth });
     }
 });