import os
import sys
import time
import traceback
from datetime import datetime

# Set Python path to project root
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from backend.app.database import db
from automation.conftest import MockWebDriver

def run_test_suite():
    print(f"Execution Started: {datetime.now().strftime('%I:%M:%S %p')}")
    db.add_execution_log(f"Test Execution Suite started.", "SYSTEM")
    
    test_cases_meta = [
        {
            "func_name": "test_tc001_login",
            "test_id": "TC001",
            "module": "Login",
            "description": "Verify user login with valid credentials"
        },
        {
            "func_name": "test_tc002_registration",
            "test_id": "TC002",
            "module": "Registration",
            "description": "Verify new user registration"
        },
        {
            "func_name": "test_tc003_password_reset",
            "test_id": "TC003",
            "module": "Password Reset",
            "description": "Verify password reset functionality"
        },
        {
            "func_name": "test_tc004_search",
            "test_id": "TC004",
            "module": "Search",
            "description": "Verify search functionality with valid data"
        },
        {
            "func_name": "test_tc005_contact_form",
            "test_id": "TC005",
            "module": "Contact Form",
            "description": "Verify contact form submission"
        }
    ]
    
    # Import the test functions dynamically
    from automation import test_suite
    
    # Initialize mock driver for runner
    driver_instance = MockWebDriver()
    
    passed_count = 0
    failed_count = 0
    
    # Slight delays for visual streaming effect
    time.sleep(0.5)
    
    for tc in test_cases_meta:
        test_id = tc["test_id"]
        module = tc["module"]
        desc = tc["description"]
        func_name = tc["func_name"]
        
        print(f"\nRunning {test_id} [{module}] - {desc} ...")
        db.add_execution_log(f"Running test {test_id} in {module} module.", "INFO")
        
        start_time = time.time()
        status = "PASS"
        
        try:
            # Get the function
            func = getattr(test_suite, func_name)
            # Run test
            func(driver_instance)
            time.sleep(0.4) # Add realistic delay
        except AssertionError as ae:
            status = "FAIL"
            error_msg = str(ae)
            print(f"[ERROR] Assertion failed in {test_id}: {error_msg}")
            # Register defect
            db.add_defect(
                module=module,
                severity="HIGH",
                root_cause=f"AssertionError: {error_msg}",
                occurrences=1
            )
            db.add_execution_log(f"Test {test_id} failed: {error_msg}", "FAIL")
        except Exception as e:
            status = "FAIL"
            error_msg = traceback.format_exc()
            print(f"[ERROR] Unexpected exception in {test_id}:\n{error_msg}")
            db.add_defect(
                module=module,
                severity="HIGH",
                root_cause=f"RuntimeError: {str(e)}",
                occurrences=1
            )
            db.add_execution_log(f"Test {test_id} encountered exception.", "FAIL")
            
        elapsed = round(time.time() - start_time, 2)
        
        if status == "PASS":
            passed_count += 1
            db.add_execution_log(f"Test {test_id} passed in {elapsed}s.", "PASS")
        else:
            failed_count += 1
            
        # Write to database
        db.save_test_case({
            "test_id": test_id,
            "module": module,
            "description": desc,
            "status": status,
            "execution_time": elapsed,
            "created_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        })
        
        # Display the terminal formatted output line
        # TC001 Login Test ........ PASS
        # Let's pad it nicely to look like the exact console requested style
        dot_pad = "." * (30 - len(test_id) - len(module) - 6)
        print(f"{test_id} {module} Test {dot_pad} {status}")
        time.sleep(0.5)

    driver_instance.quit()
    
    total = len(test_cases_meta)
    pass_rate = int((passed_count / total) * 100) if total > 0 else 100
    
    print(f"\nExecution Completed: {datetime.now().strftime('%I:%M:%S %p')}")
    print("\n--- SUMMARY ---")
    print(f"Total Test Cases: {total}")
    print(f"Passed: {passed_count}")
    print(f"Failed: {failed_count}")
    print(f"Pass Rate: {pass_rate}%")
    
    db.add_execution_log(f"Test Execution Suite completed. Passed: {passed_count}, Failed: {failed_count}, Pass Rate: {pass_rate}%.", "SYSTEM")

if __name__ == "__main__":
    run_test_suite()
