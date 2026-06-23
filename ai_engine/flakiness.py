import pandas as pd
from typing import Dict, Any, List

def detect_flaky_tests(test_cases: List[Dict[str, Any]], threshold: float = 0.15) -> Dict[str, Any]:
    """
    Analyzes historical test case execution logs to identify flaky tests.
    
    A flaky test is defined as a test that exhibits state transitions 
    (PASS -> FAIL or FAIL -> PASS) in sequential executions under the same general context.
    
    Formula: Flakiness Ratio = Status Transitions / (Total Executions - 1)
    """
    if not test_cases:
        return {"flaky_tests": [], "metrics": {}}

    # Convert to DataFrame
    df = pd.DataFrame(test_cases)
    
    # Ensure columns exist and are sorted by creation date
    if 'test_id' not in df.columns or 'status' not in df.columns:
        return {"flaky_tests": [], "metrics": {}}
        
    df['created_at'] = pd.to_datetime(df['created_at'])
    df = df.sort_values(by=['test_id', 'created_at'])
    
    flaky_summary = []
    metrics = {}
    
    for test_id, group in df.groupby('test_id'):
        statuses = group['status'].tolist()
        num_runs = len(statuses)
        
        if num_runs < 3:
            # Not enough data to confidently assert flakiness
            metrics[test_id] = {
                "flakiness_ratio": 0.0,
                "transitions": 0,
                "runs": num_runs,
                "is_flaky": False
            }
            continue
            
        # Count transitions (PASS -> FAIL or FAIL -> PASS)
        transitions = 0
        for i in range(1, len(statuses)):
            if statuses[i] != statuses[i-1]:
                transitions += 1
                
        flakiness_ratio = transitions / (num_runs - 1)
        is_flaky = flakiness_ratio >= threshold
        
        metrics[test_id] = {
            "flakiness_ratio": round(flakiness_ratio, 2),
            "transitions": transitions,
            "runs": num_runs,
            "is_flaky": bool(is_flaky)
        }
        
        if is_flaky:
            flaky_summary.append({
                "test_id": test_id,
                "module": group['module'].iloc[0],
                "flakiness_ratio": round(flakiness_ratio, 2),
                "runs": num_runs,
                "transitions": transitions
            })
            
    return {
        "flaky_tests": flaky_summary,
        "metrics": metrics
    }
