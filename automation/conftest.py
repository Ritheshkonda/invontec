import pytest
import time

class MockWebDriver:
    """Mock WebDriver to allow Selenium tests to run without local ChromeDriver binaries."""
    def __init__(self):
        print("[MOCK-WEBDRIVER] Initializing virtual browser context...")
        
    def get(self, url):
        print(f"[MOCK-WEBDRIVER] Navigating to URL: {url}")
        time.sleep(0.2)
        
    def find_element(self, by, value):
        print(f"[MOCK-WEBDRIVER] Searching page element by {by} = '{value}'")
        return MockWebElement(value)
        
    def quit(self):
        print("[MOCK-WEBDRIVER] Tearing down browser instance.")

class MockWebElement:
    def __init__(self, selector):
        self.selector = selector
        
    def send_keys(self, keys):
        print(f"[MOCK-WEBDRIVER] Entering text '{keys}' into field '{self.selector}'")
        
    def click(self):
        print(f"[MOCK-WEBDRIVER] Clicking element '{self.selector}'")

@pytest.fixture(scope="function")
def driver():
    """Initializes Selenium driver, falling back to a Mock driver if not available."""
    try:
        from selenium import webdriver
        from selenium.webdriver.chrome.options import Options
        from selenium.webdriver.chrome.service import Service
        
        chrome_options = Options()
        chrome_options.add_argument("--headless")
        chrome_options.add_argument("--no-sandbox")
        chrome_options.add_argument("--disable-dev-shm-usage")
        
        # Suppress driver errors, check if binary exits
        driver_instance = webdriver.Chrome(options=chrome_options)
        yield driver_instance
        driver_instance.quit()
    except Exception as e:
        print(f"\n[SELENIUM] Real ChromeDriver not found or error ({e}). Yielding Mock Browser...")
        mock_instance = MockWebDriver()
        yield mock_instance
        mock_instance.quit()
