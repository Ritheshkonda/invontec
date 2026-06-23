import os
import sqlite3
from datetime import datetime, timedelta
import pymongo
from pymongo.errors import ConnectionFailure, ServerSelectionTimeoutError

class DatabaseClient:
    def __init__(self):
        self.db_type = "sqlite" # Default fallback
        self.mongo_client = None
        self.mongo_db = None
        self.sqlite_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "database", "test_automation.db")
        
        # Ensure database folder exists
        os.makedirs(os.path.dirname(self.sqlite_path), exist_ok=True)
        
        # Try connecting to MongoDB
        mongo_uri = os.getenv("MONGO_URI", "mongodb://localhost:27017")
        try:
            # 2-second timeout to avoid hanging the startup
            self.mongo_client = pymongo.MongoClient(mongo_uri, serverSelectionTimeoutMS=2000)
            # Trigger connection check
            self.mongo_client.server_info()
            self.mongo_db = self.mongo_client["test_automation"]
            self.db_type = "mongodb"
            print("Successfully connected to MongoDB.")
        except (ConnectionFailure, ServerSelectionTimeoutError, Exception) as e:
            print(f"MongoDB connection failed: {e}. Falling back to SQLite at {self.sqlite_path}")
            self.db_type = "sqlite"
            
        self.init_db()

    def init_db(self):
        """Initializes tables for SQLite or collections/indexes for MongoDB."""
        if self.db_type == "sqlite":
            conn = sqlite3.connect(self.sqlite_path)
            cursor = conn.cursor()
            
            # Create TestCases table
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS test_cases (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    test_id TEXT NOT NULL,
                    module TEXT NOT NULL,
                    description TEXT,
                    status TEXT NOT NULL,
                    execution_time REAL NOT NULL,
                    created_at TEXT NOT NULL
                )
            """)
            
            # Create ExecutionLogs table
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS execution_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    timestamp TEXT NOT NULL,
                    message TEXT NOT NULL,
                    status TEXT NOT NULL
                )
            """)
            
            # Create Defects table
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS defects (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    module TEXT NOT NULL UNIQUE,
                    severity TEXT NOT NULL,
                    root_cause TEXT NOT NULL,
                    occurrences INTEGER NOT NULL
                )
            """)
            
            conn.commit()
            conn.close()
        
        # Check if database is empty. If so, seed historical test runs to train AI models
        if self.is_empty():
            self.seed_data()

    def is_empty(self) -> bool:
        if self.db_type == "mongodb":
            return self.mongo_db["test_cases"].count_documents({}) == 0
        else:
            conn = sqlite3.connect(self.sqlite_path)
            cursor = conn.cursor()
            cursor.execute("SELECT COUNT(*) FROM test_cases")
            count = cursor.fetchone()[0]
            conn.close()
            return count == 0

    def seed_data(self):
        """Seeds the database with historical data to populate the charts and train the AI engine."""
        print("Seeding initial historical data...")
        modules = ["Login", "Registration", "Payment", "Search", "Contact Form", "Settings", "Checkout"]
        descriptions = {
            "Login": "Verify user login with valid credentials",
            "Registration": "Verify new user registration",
            "Payment": "Verify payment transaction processing",
            "Search": "Verify search functionality with valid data",
            "Contact Form": "Verify contact form submission",
            "Settings": "Verify settings update functionality",
            "Checkout": "Verify cart checkout transaction"
        }
        
        # Seed historical test runs (last 10 days)
        test_cases_seed = []
        base_time = datetime.now() - timedelta(days=10)
        
        # Generate 10 batches of runs
        for run_idx in range(10):
            timestamp = (base_time + timedelta(days=run_idx)).strftime("%Y-%m-%d %H:%M:%S")
            # TC001 - Login
            # Introduce flakiness in Login and Payment
            status_tc001 = "PASS" if run_idx != 4 and run_idx != 7 else "FAIL" # Flaky Login
            test_cases_seed.append(("TC001", "Login", descriptions["Login"], status_tc001, 1.8 + (run_idx % 3) * 0.4, timestamp))
            
            # TC002 - Registration
            test_cases_seed.append(("TC002", "Registration", descriptions["Registration"], "PASS", 4.2 + (run_idx % 2) * 0.5, timestamp))
            
            # TC003 - Payment
            # Payment has high defect density, fails frequently
            status_tc003 = "PASS" if run_idx in [0, 2, 5, 8] else "FAIL"
            test_cases_seed.append(("TC003", "Payment", descriptions["Payment"], status_tc003, 5.5 + (run_idx % 4) * 0.8, timestamp))
            
            # TC004 - Search
            test_cases_seed.append(("TC004", "Search", descriptions["Search"], "PASS", 2.1 + (run_idx % 3) * 0.2, timestamp))
            
            # TC005 - Contact Form
            test_cases_seed.append(("TC005", "Contact Form", descriptions["Contact Form"], "PASS", 1.1 + (run_idx % 2) * 0.1, timestamp))

            # TC006 - Settings
            test_cases_seed.append(("TC006", "Settings", descriptions["Settings"], "PASS", 2.5 + (run_idx % 2) * 0.3, timestamp))

            # TC007 - Checkout
            status_tc007 = "PASS" if run_idx > 2 else "FAIL" # Failing early, then fixed
            test_cases_seed.append(("TC007", "Checkout", descriptions["Checkout"], status_tc007, 3.8 + (run_idx % 2) * 0.6, timestamp))

        # Insert Test Cases
        if self.db_type == "mongodb":
            mongo_docs = [
                {
                    "test_id": tc[0],
                    "module": tc[1],
                    "description": tc[2],
                    "status": tc[3],
                    "execution_time": tc[4],
                    "created_at": tc[5]
                }
                for tc in test_cases_seed
            ]
            self.mongo_db["test_cases"].insert_many(mongo_docs)
        else:
            conn = sqlite3.connect(self.sqlite_path)
            cursor = conn.cursor()
            cursor.executemany(
                "INSERT INTO test_cases (test_id, module, description, status, execution_time, created_at) VALUES (?, ?, ?, ?, ?, ?)",
                test_cases_seed
            )
            conn.commit()
            conn.close()

        # Seed Defects
        defects_seed = [
            ("Payment", "HIGH", "NullPointerException in transaction processor API", 6),
            ("Login", "MEDIUM", "Session token expiry timeout misconfiguration", 2),
            ("Checkout", "HIGH", "Database lock contention during cart checkout load test", 3)
        ]
        if self.db_type == "mongodb":
            mongo_defects = [
                {
                    "module": d[0],
                    "severity": d[1],
                    "root_cause": d[2],
                    "occurrences": d[3]
                }
                for d in defects_seed
            ]
            self.mongo_db["defects"].insert_many(mongo_defects)
        else:
            conn = sqlite3.connect(self.sqlite_path)
            cursor = conn.cursor()
            cursor.executemany(
                "INSERT OR REPLACE INTO defects (module, severity, root_cause, occurrences) VALUES (?, ?, ?, ?)",
                defects_seed
            )
            conn.commit()
            conn.close()

        # Seed initial Execution Logs
        logs_seed = [
            (datetime.now().strftime("%Y-%m-%d %H:%M:%S"), "Database initialized and seeded.", "INFO")
        ]
        if self.db_type == "mongodb":
            mongo_logs = [
                {
                    "timestamp": l[0],
                    "message": l[1],
                    "status": l[2]
                }
                for l in logs_seed
            ]
            self.mongo_db["execution_logs"].insert_many(mongo_logs)
        else:
            conn = sqlite3.connect(self.sqlite_path)
            cursor = conn.cursor()
            cursor.executemany(
                "INSERT INTO execution_logs (timestamp, message, status) VALUES (?, ?, ?)",
                logs_seed
            )
            conn.commit()
            conn.close()

    # --- DB Operations API ---

    def get_test_cases(self, limit=1000):
        if self.db_type == "mongodb":
            results = list(self.mongo_db["test_cases"].find().sort("created_at", pymongo.DESCENDING).limit(limit))
            for r in results:
                r["id"] = str(r["_id"])
                r["_id"] = str(r["_id"])
            return results
        else:
            conn = sqlite3.connect(self.sqlite_path)
            conn.row_factory = sqlite3.Row
            cursor = conn.cursor()
            cursor.execute("SELECT * FROM test_cases ORDER BY created_at DESC LIMIT ?", (limit,))
            rows = cursor.fetchall()
            conn.close()
            return [dict(row) for row in rows]

    def save_test_case(self, test_case_data):
        if "created_at" not in test_case_data:
            test_case_data["created_at"] = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            
        if self.db_type == "mongodb":
            self.mongo_db["test_cases"].insert_one(test_case_data)
        else:
            conn = sqlite3.connect(self.sqlite_path)
            cursor = conn.cursor()
            cursor.execute(
                "INSERT INTO test_cases (test_id, module, description, status, execution_time, created_at) VALUES (?, ?, ?, ?, ?, ?)",
                (
                    test_case_data["test_id"],
                    test_case_data["module"],
                    test_case_data["description"],
                    test_case_data["status"],
                    test_case_data["execution_time"],
                    test_case_data["created_at"]
                )
            )
            conn.commit()
            conn.close()

    def get_defects(self):
        if self.db_type == "mongodb":
            results = list(self.mongo_db["defects"].find())
            for r in results:
                r["id"] = str(r["_id"])
                r["_id"] = str(r["_id"])
            return results
        else:
            conn = sqlite3.connect(self.sqlite_path)
            conn.row_factory = sqlite3.Row
            cursor = conn.cursor()
            cursor.execute("SELECT * FROM defects")
            rows = cursor.fetchall()
            conn.close()
            return [dict(row) for row in rows]

    def add_defect(self, module, severity, root_cause, occurrences=1):
        if self.db_type == "mongodb":
            self.mongo_db["defects"].update_one(
                {"module": module},
                {
                    "$set": {"severity": severity, "root_cause": root_cause},
                    "$inc": {"occurrences": occurrences}
                },
                upsert=True
            )
        else:
            conn = sqlite3.connect(self.sqlite_path)
            cursor = conn.cursor()
            cursor.execute("""
                INSERT INTO defects (module, severity, root_cause, occurrences)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(module) DO UPDATE SET
                    severity=excluded.severity,
                    root_cause=excluded.root_cause,
                    occurrences=defects.occurrences + excluded.occurrences
            """, (module, severity, root_cause, occurrences))
            conn.commit()
            conn.close()

    def get_execution_logs(self, limit=100):
        if self.db_type == "mongodb":
            results = list(self.mongo_db["execution_logs"].find().sort("timestamp", pymongo.DESCENDING).limit(limit))
            for r in results:
                r["id"] = str(r["_id"])
                r["_id"] = str(r["_id"])
            return results
        else:
            conn = sqlite3.connect(self.sqlite_path)
            conn.row_factory = sqlite3.Row
            cursor = conn.cursor()
            cursor.execute("SELECT * FROM execution_logs ORDER BY timestamp DESC LIMIT ?", (limit,))
            rows = cursor.fetchall()
            conn.close()
            return [dict(row) for row in rows]

    def add_execution_log(self, message, status="INFO"):
        timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        if self.db_type == "mongodb":
            self.mongo_db["execution_logs"].insert_one({
                "timestamp": timestamp,
                "message": message,
                "status": status
            })
        else:
            conn = sqlite3.connect(self.sqlite_path)
            cursor = conn.cursor()
            cursor.execute(
                "INSERT INTO execution_logs (timestamp, message, status) VALUES (?, ?, ?)",
                (timestamp, message, status)
            )
            conn.commit()
            conn.close()

    def clear_execution_logs(self):
        if self.db_type == "mongodb":
            self.mongo_db["execution_logs"].delete_many({})
        else:
            conn = sqlite3.connect(self.sqlite_path)
            cursor = conn.cursor()
            cursor.execute("DELETE FROM execution_logs")
            conn.commit()
            conn.close()

# Singleton instance
db = DatabaseClient()
