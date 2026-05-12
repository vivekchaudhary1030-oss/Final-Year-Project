import pymongo
import sys


# MongoDB Database Configuration


# Standard local MongoDB connection string
MONGO_URI = "mongodb://localhost:27017/"
DB_NAME = "stockvision_db"

try:
    # Initialize the MongoDB client with a 5-second timeout
    client = pymongo.MongoClient(MONGO_URI, serverSelectionTimeoutMS=5000)
    
    # Test the connection to ensure MongoDB is running
    client.server_info() 
    
    # Define the main database
    db = client[DB_NAME]
    
    # Define the collections (Tables)
    # MongoDB will auto-create these the first time we insert data
    users_collection = db["users"]
    watchlist_collection = db["watchlist"]
    search_history_collection = db["search_history"]

    if __name__ == "__main__":
        print("✅ Successfully connected to local MongoDB (stockvision_db).")

except pymongo.errors.ServerSelectionTimeoutError as err:
    print("❌ ERROR: Could not connect to MongoDB.")
    print("Please ensure MongoDB installed correctly and is running.")
    print(f"Details: {err}")
    # Exit the application if the database is not reachable
    sys.exit(1)