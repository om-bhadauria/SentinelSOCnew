#!/usr/bin/env python3
import json
import time
import argparse
import requests
import sys
import os

BACKEND_URL = os.environ.get("BACKEND_URL", "http://localhost:4000")
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
SCENARIO_FILE = os.path.join(SCRIPT_DIR, "../seed/demo_scenario.json")
DEMO_ADMIN_EMAIL = os.environ.get("DEMO_ADMIN_EMAIL", "admin@sentinel.soc")
DEMO_ADMIN_PASS = os.environ.get("DEMO_ADMIN_PASS")

def check_health():
    try:
        res = requests.get(f"{BACKEND_URL}/healthz", timeout=3)
        if res.status_code == 200:
            print("[+] Backend /healthz is UP")
            return True
        else:
            print(f"[-] Backend /healthz returned non-200: {res.status_code}")
            return False
    except requests.ConnectionError:
        print("[-] Fatal: Backend is unreachable. Please start it on port 4000.")
        return False

def get_auth_token():
    if not DEMO_ADMIN_PASS:
        print("[!] Warning: DEMO_ADMIN_PASS environment variable not set. Proceeding without token.")
        return None
    try:
        login_res = requests.post(
            f"{BACKEND_URL}/api/login",
            json={"email": DEMO_ADMIN_EMAIL, "password": DEMO_ADMIN_PASS},
            timeout=5
        )
        if login_res.status_code == 200:
            token = login_res.json().get("token")
            print("[+] Successfully authenticated as Demo Admin with signed JWT")
            return token
        else:
            print(f"[!] Warning: Demo admin login returned {login_res.status_code}. Proceeding without token.")
            return None
    except Exception as e:
        print(f"[!] Warning: Authentication failed ({e}). Proceeding without token.")
        return None

def run_scenario(fast_mode=False, token=None):
    with open(SCENARIO_FILE, 'r') as f:
        data = json.load(f)

    print(f"\n==========================================")
    print(f"Executing: {data['scenario']}")
    print(f"Actor Scope: {data['actors']}")
    print(f"Mode: {'FAST' if fast_mode else 'REALTIME'}")
    print(f"==========================================\n")

    for step in data['sequence']:
        print(f"-> Step {step['step']}: {step['name']}")
        
        headers = {'Content-Type': 'application/json'}
        if token:
            headers['Authorization'] = f"Bearer {token}"
        if 'override_ip' in step:
            # Fake the real IP header for express heuristics
            headers['x-forwarded-for'] = step['override_ip']

        url = f"{BACKEND_URL}{step['endpoint']}"
        try:
            req = requests.post(url, json=step['payload'], headers=headers)
            if req.status_code in [200, 201]:
                print(f"   [OK] {req.status_code} - {req.json().get('message') or 'Success'}")
            else:
                print(f"   [WARN] {req.status_code} - {req.text}")
        except Exception as e:
            print(f"   [ERROR] Connection error processing step {step['step']}: {e}")
            sys.exit(1)

        if not fast_mode:
            delay = int(step.get('delay_ms', 0)) / 1000.0
            if delay > 0:
                print(f"   (Waiting {delay}s...)")
                time.sleep(delay)

    print("\n[+] Demo Execution Complete.")
    print("-> Check the React Dashboard! You should see a highly visible AUTO-MITIGATED incident.")

if __name__ == "__main__":
    parser = argparse.ArgumentParser("SentinelSOC Reliable Demo Runner")
    parser.add_argument("--fast", action="store_true", help="Bypass all delays and inject immediately")
    args = parser.parse_args()

    if check_health():
        token = get_auth_token()
        run_scenario(fast_mode=args.fast, token=token)
