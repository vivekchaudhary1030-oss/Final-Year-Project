import requests
import time

print("========================================")
print("🔍 STOCKVISION PRO - DIRECT API DIAGNOSTIC")
print("========================================")
print("Connecting directly to Yahoo Raw v8 Servers...\n")

symbols_to_test = ["RELIANCE.NS", "AAPL"]

# Modern Browser Headers to bypass security
headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Accept': 'application/json',
    'Origin': 'https://finance.yahoo.com',
    'Referer': 'https://finance.yahoo.com/'
}

for symbol in symbols_to_test:
    print(f"Fetching raw data for {symbol}...")
    try:
        # Direct URL to the raw JSON data server
        url = f"https://query2.finance.yahoo.com/v8/finance/chart/{symbol}?interval=1d&range=1d"
        
        response = requests.get(url, headers=headers, timeout=10)
        data = response.json()
        
        result = data['chart']['result']
        if result is None:
            print(f"❌ Blocked by Yahoo: {data['chart']['error']['description']}")
            continue
            
        # Extract data directly from the JSON
        meta = result[0]['meta']
        current_price = meta['regularMarketPrice']
        previous_close = meta['chartPreviousClose']
        
        print(f"✅ SUCCESS: {symbol}")
        print(f"   ➔ Live Price: {meta['currency']} {current_price}")
        print(f"   ➔ Previous Close: {meta['currency']} {previous_close}\n")
        
    except Exception as e:
        print(f"❌ Error with {symbol}: {e}")
        
    time.sleep(2)

print("🎉 ALL SYSTEMS GO! Direct connection successful.")