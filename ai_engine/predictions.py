import numpy as np
import pandas as pd
from sklearn.tree import DecisionTreeClassifier
from sklearn.preprocessing import LabelEncoder
from typing import Dict, Any, List, Tuple

def predict_test_failures(test_cases: List[Dict[str, Any]], defects: List[Dict[str, Any]], upcoming_tests: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """
    Trains a DecisionTreeClassifier using historical test runs and defect records,
    then predicts the failure probability of the upcoming test suite runs.
    
    If the historical dataset is too small, a heuristic scoring method is used as a fallback.
    """
    if not test_cases:
        return [{"test_id": t["test_id"], "failure_probability": 0.1} for t in upcoming_tests]

    df = pd.DataFrame(test_cases)
    
    # Calculate defect features per module
    defect_counts = {}
    for d in defects:
        defect_counts[d["module"]] = d.get("occurrences", 0)
        
    df['module_defect_count'] = df['module'].map(defect_counts).fillna(0)
    
    # Add historical failure rate per test_id
    history_fail_rates = {}
    for test_id, group in df.groupby('test_id'):
        failures = sum(1 for status in group['status'] if status == "FAIL")
        history_fail_rates[test_id] = failures / len(group)
        
    # Minimum training set size check
    if len(df) >= 10 and df['status'].nunique() > 1:
        try:
            # Prepare training features
            le_test = LabelEncoder()
            le_module = LabelEncoder()
            
            df['test_id_encoded'] = le_test.fit_transform(df['test_id'])
            df['module_encoded'] = le_module.fit_transform(df['module'])
            
            X = df[['test_id_encoded', 'module_encoded', 'execution_time', 'module_defect_count']]
            y = (df['status'] == "FAIL").astype(int)
            
            # Train decision tree classifier
            model = DecisionTreeClassifier(max_depth=3, random_state=42)
            model.fit(X, y)
            
            predictions = []
            for t in upcoming_tests:
                test_id = t["test_id"]
                module = t["module"]
                
                # Check for unseen labels in encoders
                if test_id in le_test.classes_:
                    test_enc = le_test.transform([test_id])[0]
                else:
                    test_enc = -1
                    
                if module in le_module.classes_:
                    mod_enc = le_module.transform([module])[0]
                else:
                    mod_enc = -1
                    
                exec_time = t.get("execution_time", 2.0)
                defect_cnt = defect_counts.get(module, 0)
                
                feature_row = pd.DataFrame([[test_enc, mod_enc, exec_time, defect_cnt]], columns=X.columns)
                prob = model.predict_proba(feature_row)[0][1] # Probability of class 1 (FAIL)
                
                predictions.append({
                    "test_id": test_id,
                    "module": module,
                    "failure_probability": round(float(prob), 2)
                })
            return predictions
        except Exception as e:
            print(f"ML Model training failed: {e}. Falling back to heuristics.")
            
    # Heuristic Fallback
    predictions = []
    for t in upcoming_tests:
        test_id = t["test_id"]
        module = t["module"]
        
        hist_fail_rate = history_fail_rates.get(test_id, 0.1)
        defect_cnt = defect_counts.get(module, 0)
        
        # Scale logic: higher history fail rate + module defects = higher fail probability
        score = 0.5 * hist_fail_rate + 0.1 * min(defect_cnt, 5)
        # Cap between 5% and 95%
        score = max(0.05, min(0.95, score))
        
        predictions.append({
            "test_id": test_id,
            "module": module,
            "failure_probability": round(float(score), 2)
        })
        
    return predictions
