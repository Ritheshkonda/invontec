import os
import sys
import subprocess
import asyncio
from datetime import datetime, timedelta
from fastapi import FastAPI, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import List, Dict, Any

# Set path to project root
PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
if PROJECT_ROOT not in sys.path:
    sys.path.append(PROJECT_ROOT)

from backend.app.database import db
from ai_engine.flakiness import detect_flaky_tests
from ai_engine.predictions import predict_test_failures
from ai_engine.prioritization import prioritize_regression_tests
from ai_engine.advisor import generate_improvement_recommendations

app = FastAPI(
    title="Continuous Test Automation Improvement API",
    description="Backend API powering the AI-driven QA Analytics Dashboard",
    version="1.0.0"
)

# Enable CORS for frontend development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class TestCaseCreate(BaseModel):
    test_id: str
    module: str
    description: str
    status: str
    execution_time: float

class DefectCreate(BaseModel):
    module: str
    severity: str
    root_cause: str
    occurrences: int

@app.get("/")
def read_root():
    return {"status": "online", "message": "Test Automation Dashboard API is running."}

@app.get("/api/tests")
@app.get("/tests")
def get_tests(limit: int = 1000):
    """Retrieves executed test cases from the database."""
    return db.get_test_cases(limit=limit)

@app.get("/api/execution-logs")
@app.get("/execution-log")
def get_execution_logs(limit: int = 100):
    """Retrieves stored execution logs."""
    return db.get_execution_logs(limit=limit)

@app.get("/api/summary")
@app.get("/summary")
def get_summary():
    """Calculates aggregated execution statistics based on the latest run of each test case."""
    test_cases = db.get_test_cases()
    if not test_cases:
        return {
            "total_test_cases": 0,
            "passed": 0,
            "failed": 0,
            "pass_rate": 0,
            "avg_execution_time": 0.0
        }
    
    # Group by test_id to get the latest run for each test
    latest_runs = {}
    for tc in sorted(test_cases, key=lambda x: x["created_at"]):
        latest_runs[tc["test_id"]] = tc
        
    runs = list(latest_runs.values())
    total = len(runs)
    passed = sum(1 for r in runs if r["status"] == "PASS")
    failed = total - passed
    pass_rate = int((passed / total) * 100) if total > 0 else 0
    avg_time = round(sum(r["execution_time"] for r in runs) / total, 2) if total > 0 else 0.0
    
    return {
        "total_test_cases": total,
        "passed": passed,
        "failed": failed,
        "pass_rate": pass_rate,
        "avg_execution_time": avg_time
    }

async def run_test_runner_generator():
    """
    Subprocess runner that executes the test suite script and yields
    stdout line-by-line using Server-Sent Events (SSE).
    """
    # Execute the python script in a separate process
    cmd = [sys.executable, os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "automation", "run_runner.py")]
    
    process = subprocess.Popen(
        cmd,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        bufsize=1,
        env=os.environ.copy()
    )
    
    # Loop over stdout as lines are printed
    while True:
        line = process.stdout.readline()
        if not line and process.poll() is not None:
            break
        if line:
            # Yield formatted data event for EventSource
            yield f"data: {line.strip()}\n\n"
            # Yield a small delay to prevent blocking FastAPI event loop
            await asyncio.sleep(0.02)
            
    process.stdout.close()
    process.wait()

@app.post("/api/run-tests")
@app.post("/run-tests")
def run_tests():
    """Triggers execution suite and streams execution console output using SSE."""
    return StreamingResponse(run_test_runner_generator(), media_type="text/event-stream")

@app.get("/api/analytics")
@app.get("/analytics")
def get_analytics():
    """Generates processed data structures for charts/visualizations."""
    test_cases = db.get_test_cases()
    defects = db.get_defects()
    
    # 1. Pass vs Fail Pie Chart
    # Group by latest state of each unique test case
    latest_runs = {}
    for tc in sorted(test_cases, key=lambda x: x["created_at"]):
        latest_runs[tc["test_id"]] = tc
        
    runs = list(latest_runs.values())
    passed = sum(1 for r in runs if r["status"] == "PASS")
    failed = len(runs) - passed
    
    pie_chart = [
        {"name": "PASS", "value": passed, "color": "#10B981"},
        {"name": "FAIL", "value": failed, "color": "#EF4444"}
    ]
    
    # 2. Execution Time Bar Chart (for latest run)
    bar_chart = [
        {
            "test_id": r["test_id"],
            "module": r["module"],
            "execution_time": r["execution_time"]
        }
        for r in sorted(runs, key=lambda x: x["test_id"])
    ]
    
    # 3. Test Trends Line Chart (over previous days)
    # Group all test runs by date
    trends_map = {}
    for tc in test_cases:
        # Extract YYYY-MM-DD
        date_str = tc["created_at"].split(" ")[0]
        if date_str not in trends_map:
            trends_map[date_str] = []
        trends_map[date_str].append(tc)
        
    trends_chart = []
    # Sort dates chronological
    for date_str in sorted(trends_map.keys()):
        day_runs = trends_map[date_str]
        day_total = len(day_runs)
        day_passed = sum(1 for r in day_runs if r["status"] == "PASS")
        day_pass_rate = int((day_passed / day_total) * 100) if day_total > 0 else 0
        
        # Calculate coverage (cumulative or daily active modules)
        active_modules = len(set(r["module"] for r in day_runs))
        coverage_pct = min(100, int((active_modules / 7) * 100)) # Base 7 total modules
        
        trends_chart.append({
            "date": date_str,
            "pass_rate": day_pass_rate,
            "coverage": coverage_pct
        })
        
    # 4. Module-wise Defect Heatmap (combining severities)
    # Expose defect data for custom CSS layout grid
    heatmap_chart = []
    for d in defects:
        heatmap_chart.append({
            "module": d["module"],
            "severity": d["severity"],
            "root_cause": d["root_cause"],
            "occurrences": d["occurrences"]
        })
        
    # Always ensure some mock modules are in the heatmap for display even if empty
    modules_set = set(d["module"] for d in defects)
    all_modules = ["Login", "Registration", "Payment", "Search", "Contact Form", "Settings", "Checkout"]
    for m in all_modules:
        if m not in modules_set:
            heatmap_chart.append({
                "module": m,
                "severity": "LOW",
                "root_cause": "N/A",
                "occurrences": 0
            })
            
    return {
        "pie_chart": pie_chart,
        "bar_chart": bar_chart,
        "trends_chart": trends_chart,
        "heatmap_chart": heatmap_chart
    }

@app.get("/api/recommendations")
@app.get("/recommendations")
def get_recommendations():
    """Runs AI engine to detect flakiness, predict failure, and advise improvements."""
    test_cases = db.get_test_cases()
    defects = db.get_defects()
    
    # 1. Detect flaky tests
    flaky_results = detect_flaky_tests(test_cases)
    
    # List of unique test metadata for prediction input
    latest_runs = {}
    for tc in sorted(test_cases, key=lambda x: x["created_at"]):
        latest_runs[tc["test_id"]] = tc
    runs = list(latest_runs.values())
    
    # 2 & 3. Run Predictor on upcoming suite
    upcoming_suite = [
        {
            "test_id": r["test_id"],
            "module": r["module"],
            "execution_time": r["execution_time"]
        }
        for r in runs
    ]
    predictions = predict_test_failures(test_cases, defects, upcoming_suite)
    
    # 4. Prioritize regression tests
    prioritized_suite = prioritize_regression_tests(upcoming_suite, predictions, flaky_results, defects)
    
    # 5. Generate improvement recommendations & health score
    improvement_advice = generate_improvement_recommendations(test_cases, defects, flaky_results)
    
    # Track Health history for improvement charts
    health_history = [
        {"cycle": "Cycle 1", "health_score": 70, "coverage": 65},
        {"cycle": "Cycle 2", "health_score": 73, "coverage": 70},
        {"cycle": "Cycle 3", "health_score": 75, "coverage": 75},
        {"cycle": "Cycle 4", "health_score": 78, "coverage": 80},
        {"cycle": "Cycle 5", "health_score": improvement_advice["health_score"], "coverage": 85}
    ]
    
    return {
        "health_score": improvement_advice["health_score"],
        "recommendations": improvement_advice["recommendations"],
        "flaky_tests": flaky_results["flaky_tests"],
        "prioritized_regression": prioritized_suite,
        "health_history": health_history
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.app.main:app", host="127.0.0.1", port=8000, reload=True)
