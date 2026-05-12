from flask import Flask, render_template, request, jsonify, session, redirect, url_for
import bcrypt
import requests
import pandas as pd
import numpy as np
from sklearn.linear_model import LinearRegression
from datetime import datetime, timedelta
import os
from bson.objectid import ObjectId

# Import database collections from our config file
from config import users_collection, watchlist_collection, search_history_collection

app = Flask(__name__)
app.secret_key = "stockvision_pro_super_secret_key_windows7"

# Configure Upload Folder
UPLOAD_FOLDER = os.path.join('static', 'uploads')
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
os.makedirs(UPLOAD_FOLDER, exist_ok=True)


# YAHOO FINANCE RAW API HEADERS 
HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Accept': 'application/json',
    'Origin': 'https://finance.yahoo.com',
    'Referer': 'https://finance.yahoo.com/'
}


# HELPER DECORATOR

from functools import wraps
def login_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_id' not in session:
            return redirect(url_for('login'))
        return f(*args, **kwargs)
    return decorated_function


@app.route('/')
def index():
    if 'user_id' in session:
        return redirect(url_for('home'))
    return redirect(url_for('login'))

@app.route('/login', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        email = request.form.get('email')
        password = request.form.get('password')
        
        user = users_collection.find_one({"email": email})
        if user and bcrypt.checkpw(password.encode('utf-8'), user['password_hash']):
            session['user_id'] = str(user['_id'])
            session['full_name'] = user['full_name']
            return redirect(url_for('home'))
        else:
            return render_template('login.html', error="Invalid email or password")
    return render_template('login.html')

@app.route('/register', methods=['GET', 'POST'])
def register():
    if request.method == 'POST':
        full_name = request.form.get('full_name')
        email = request.form.get('email')
        password = request.form.get('password')
        
        if users_collection.find_one({"email": email}):
            return render_template('register.html', error="Email already registered")
            
        hashed_password = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt())
        
        user_data = {
            "full_name": full_name,
            "email": email,
            "phone": request.form.get('phone'),
            "password_hash": hashed_password,
            "profile_image": "default.png",
            "bio": "",
            "location": "",
            "created_at": datetime.now()
        }
        users_collection.insert_one(user_data)
        return redirect(url_for('login'))
    return render_template('register.html')

@app.route('/logout')
def logout():
    session.clear()
    return redirect(url_for('login'))

@app.route('/home')
@login_required
def home():
    return render_template('home.html', user_name=session.get('full_name'))

@app.route('/stock-analysis')
@login_required
def stock_analysis():
    return render_template('stock_analysis.html', user_name=session.get('full_name'))

@app.route('/stock-detail/<symbol>')
@login_required
def stock_detail(symbol):
    search_history_collection.insert_one({
        "user_id": session['user_id'],
        "symbol": symbol,
        "searched_at": datetime.now()
    })
    return render_template('stock_detail.html', symbol=symbol, user_name=session.get('full_name'))

@app.route('/profile')
@login_required
def profile():
    user = users_collection.find_one({"_id": ObjectId(session['user_id'])})
    return render_template('profile.html', user=user, user_name=session.get('full_name'))


@app.route('/api/search')
def api_search():
    query = request.args.get('q', '')
    if not query: return jsonify([])
    try:
        url = f"https://query2.finance.yahoo.com/v1/finance/search?q={query}"
        res = requests.get(url, headers=HEADERS, timeout=5).json()
        results = []
        for quote in res.get('quotes', []):
            if quote.get('quoteType') in ['EQUITY', 'CRYPTOCURRENCY', 'ETF', 'INDEX']:
                results.append({
                    "symbol": quote.get('symbol'),
                    "name": quote.get('shortname', quote.get('longname', quote.get('symbol'))),
                    "exchange": quote.get('exchange'),
                    "type": quote.get('quoteType')
                })
        return jsonify(results[:10])
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/stock-detail/<symbol>')
def api_stock_detail(symbol):
    try:
        
        chart_url = f"https://query2.finance.yahoo.com/v8/finance/chart/{symbol}?interval=1d&range=1y"
        chart_res = requests.get(chart_url, headers=HEADERS, timeout=10).json()
        
        result = chart_res.get('chart', {}).get('result')
        if not result:
            return jsonify({"error": "Stock not found"}), 404
            
        meta = result[0]['meta']
        indicators = result[0]['indicators']['quote'][0]
        
       
        valid_highs = [h for h in indicators.get('high', []) if h is not None]
        valid_lows = [l for l in indicators.get('low', []) if l is not None]
        
        h52 = max(valid_highs) if valid_highs else meta.get('regularMarketPrice')
        l52 = min(valid_lows) if valid_lows else meta.get('regularMarketPrice')

        
        summ_url = f"https://query2.finance.yahoo.com/v10/finance/quoteSummary/{symbol}?modules=summaryDetail,defaultKeyStatistics"
        summ_res = requests.get(summ_url, headers=HEADERS, timeout=10).json()
        
        summary = summ_res.get('quoteSummary', {}).get('result', [{}])[0]
        detail = summary.get('summaryDetail', {})
        stats = summary.get('defaultKeyStatistics', {})

        return jsonify({
            "symbol": symbol,
            "name": meta.get('shortName') or symbol,
            "price": meta.get('regularMarketPrice') or 0,
            "change": (meta.get('regularMarketPrice') or 0) - (meta.get('chartPreviousClose') or 0),
            "change_percent": (((meta.get('regularMarketPrice') or 0) - (meta.get('chartPreviousClose') or 0)) / (meta.get('chartPreviousClose') or 1)) * 100,
            "exchange": meta.get('exchangeName') or 'N/A',
            
            # Fundamentals from summaryDetail or KeyStatistics
            "market_cap": detail.get('marketCap', {}).get('raw', 'N/A'),
            "pe_ratio": detail.get('trailingPE', {}).get('raw', 'N/A'),
            "eps": stats.get('trailingEps', {}).get('raw', 'N/A'),
            "high_52": detail.get('fiftyTwoWeekHigh', {}).get('raw') or h52,
            "low_52": detail.get('fiftyTwoWeekLow', {}).get('raw') or l52,
            "dividend_yield": detail.get('dividendYield', {}).get('raw', 'N/A'),
            "beta": stats.get('beta', {}).get('raw', 'N/A'),
            "volume": detail.get('regularMarketVolume', {}).get('raw') or meta.get('regularMarketVolume', 'N/A'),
            
            "description": f"Detailed profile for {symbol}. Fundamental data fetched via deep-sync.",
            "sector": "Market Data",
            "industry": "Financials",
            "website": f"https://finance.yahoo.com/quote/{symbol}",
            "market_status": "OPEN"
        })
    except Exception as e:
        print(f"Stats Error: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/api/chart/<symbol>')
def api_chart(symbol):
    period = request.args.get('period', '6mo')
    interval = '1wk' if period == '5y' else '1d'
    try:
        url = f"https://query2.finance.yahoo.com/v8/finance/chart/{symbol}?range={period}&interval={interval}"
        res = requests.get(url, headers=HEADERS, timeout=10).json()
        
        chart_data = res['chart']['result'][0]
        timestamps = chart_data['timestamp']
        quote = chart_data['indicators']['quote'][0]
        
        formatted_data = []
        for i in range(len(timestamps)):
            if quote['close'][i] is not None:
                formatted_data.append({
                    "time": datetime.fromtimestamp(timestamps[i]).strftime('%Y-%m-%d'),
                    "open": round(quote['open'][i], 2),
                    "high": round(quote['high'][i], 2),
                    "low": round(quote['low'][i], 2),
                    "close": round(quote['close'][i], 2),
                    "value": round(quote['close'][i], 2)
                })

        return jsonify(formatted_data)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/predict/<symbol>')
def api_predict(symbol):
    try:
        # Fetch 1 year of data for AI Training
        url = f"https://query2.finance.yahoo.com/v8/finance/chart/{symbol}?range=1y&interval=1d"
        res = requests.get(url, headers=HEADERS, timeout=5).json()
        closes = res['chart']['result'][0]['indicators']['quote'][0]['close']
        
        # Clean data (remove nulls)
        valid_closes = [c for c in closes if c is not None]
        
        if len(valid_closes) < 30:
            return jsonify({"error": "Not enough historical data for AI prediction."})
            
        # Prepare Data for Linear Regression
        X = np.arange(len(valid_closes)).reshape(-1, 1) # Days
        y = np.array(valid_closes)                      # Prices
        
        # Train AI Model
        model = LinearRegression()
        model.fit(X, y)
        
        # Predict Next 7 Days
        last_day = len(valid_closes)
        future_days = np.array([[last_day + i] for i in range(1, 8)])
        predictions = model.predict(future_days)
        
        # Determine Recommendation
        current_price = valid_closes[-1]
        future_price = predictions[-1]
        change_pct = ((future_price - current_price) / current_price) * 100
        
        if change_pct > 2:
            recommendation = "BUY"
            confidence = min(60 + change_pct * 2, 95)
        elif change_pct < -2:
            recommendation = "SELL"
            confidence = min(60 + abs(change_pct) * 2, 95)
        else:
            recommendation = "HOLD"
            confidence = 50 + abs(change_pct) * 5

        dates = [(datetime.now() + timedelta(days=i)).strftime('%Y-%m-%d') for i in range(1, 8)]
        
        return jsonify({
            "dates": dates,
            "predicted_prices": [round(p, 2) for p in predictions],
            "recommendation": recommendation,
            "confidence": round(confidence, 1),
            "expected_change_pct": round(change_pct, 2)
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/news/<symbol>')
def api_news(symbol):
    try:
        # We can extract recent news directly from the Yahoo search endpoint!
        url = f"https://query2.finance.yahoo.com/v1/finance/search?q={symbol}"
        res = requests.get(url, headers=HEADERS, timeout=5).json()
        
        results = []
        for item in res.get('news', [])[:5]:
            # Convert timestamp
            pub_date = datetime.fromtimestamp(item.get('providerPublishTime', 0)).strftime('%Y-%m-%d %H:%M')
            results.append({
                "title": item.get('title'),
                "publisher": item.get('publisher'),
                "link": item.get('link'),
                "date": pub_date
            })
            
        if not results:
            return jsonify([{"title": "No recent news available for this asset.", "publisher": "System", "link": "#", "date": "Now"}])
            
        return jsonify(results)
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route('/api/watchlist/add', methods=['POST'])
@login_required
def add_watchlist():
    data = request.json
    symbol = data.get('symbol')
    
    if not symbol: 
        return jsonify({"error": "Symbol required"}), 400
    
    # Check if already in watchlist
    exists = watchlist_collection.find_one({"user_id": session['user_id'], "stock_symbol": symbol})
    if exists: 
        return jsonify({"message": "Already in watchlist"}), 200
    
    watchlist_collection.insert_one({
        "user_id": session['user_id'],
        "stock_symbol": symbol,
        "exchange": data.get('exchange', 'Unknown'),
        "added_at": datetime.now()
    })
    return jsonify({"message": "Added to watchlist"}), 200

@app.route('/api/watchlist/remove', methods=['POST'])
@login_required
def remove_watchlist():
    symbol = request.json.get('symbol')
    watchlist_collection.delete_one({"user_id": session['user_id'], "stock_symbol": symbol})
    return jsonify({"message": "Removed from watchlist"}), 200

@app.route('/api/watchlist/check/<symbol>')
@login_required
def check_watchlist(symbol):
    exists = watchlist_collection.find_one({"user_id": session['user_id'], "stock_symbol": symbol})
    return jsonify({"is_watchlisted": bool(exists)})

@app.route('/api/watchlist')
@login_required
def get_watchlist():
    items = list(watchlist_collection.find({"user_id": session['user_id']}, {'_id': 0}))
    return jsonify(items)


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)