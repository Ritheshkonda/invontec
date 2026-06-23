from typing import Dict, Any, List

def prioritize_regression_tests(
    upcoming_tests: List[Dict[str, Any]], 
    predictions: List[Dict[str, Any]], 
    flakiness_metrics: Dict[str, Any], 
    defects: List[Dict[str, Any]]
) -> List[Dict[str, Any]]:
    """
    Ranks upcoming test cases in order of execution priority.
    
    Priority Score = 0.5 * Failure Probability + 0.3 * Flakiness Ratio + 0.2 * Module Defect Weight
    
    Defect Severity Weights:
      - HIGH: 1.0
      - MEDIUM: 0.6
      - LOW: 0.3
      - NONE: 0.0
    """
    # Create lookups
    pred_lookup = {p["test_id"]: p["failure_probability"] for p in predictions}
    flaky_lookup = {
        tid: info["flakiness_ratio"] 
        for tid, info in flakiness_metrics.get("metrics", {}).items()
    }
    
    defect_weights = {}
    for d in defects:
        severity = d.get("severity", "LOW").upper()
        weight = 0.3
        if severity == "HIGH":
            weight = 1.0
        elif severity == "MEDIUM":
            weight = 0.6
            
        defect_weights[d["module"]] = weight
        
    prioritized_list = []
    for t in upcoming_tests:
        test_id = t["test_id"]
        module = t["module"]
        
        fail_prob = pred_lookup.get(test_id, 0.1)
        flaky_ratio = flaky_lookup.get(test_id, 0.0)
        defect_weight = defect_weights.get(module, 0.0)
        
        # Calculate Risk-based Priority Score
        priority_score = (0.5 * fail_prob) + (0.3 * flaky_ratio) + (0.2 * defect_weight)
        priority_score = round(priority_score, 3)
        
        # Classify Priority Level
        if priority_score >= 0.6:
            priority_level = "CRITICAL"
        elif priority_score >= 0.35:
            priority_level = "HIGH"
        elif priority_score >= 0.15:
            priority_level = "MEDIUM"
        else:
            priority_level = "LOW"
            
        prioritized_list.append({
            **t,
            "priority_score": priority_score,
            "priority_level": priority_level,
            "failure_probability": fail_prob,
            "flakiness_ratio": flaky_ratio
        })
        
    # Sort in descending order of priority score
    prioritized_list.sort(key=lambda x: x["priority_score"], reverse=True)
    return prioritized_list
