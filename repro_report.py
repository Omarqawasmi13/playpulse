
import requests
import json
import time
import uuid

BASE_URL = 'http://localhost:5000/api'
GAME_ID = 'reaction_time'

def run_test():
    print(f"1. Starting Session for {GAME_ID}...")
    try:
        # Create a session
        payload = {
            'game_id': GAME_ID,
            'child_id': str(uuid.uuid4())
        }
        res = requests.post(f'{BASE_URL}/sessions/start', json=payload)
        
        if res.status_code != 200:
            print(f"FAILED to start session: {res.status_code} {res.text}")
            return
        
        data = res.json()
        session_id = data['session_id']
        child_id = data['child_id']
        print(f"Session Started: {session_id} (Child: {child_id})")
        
        # Log events
        print("2. Logging Events...")
        ts_now = "2024-01-01T12:00:00.000Z"
        
        events = [
            {
                'session_id': session_id,
                'child_id': child_id,
                'game_id': GAME_ID,
                'event_type': 'correct_tap', 
                'payload': {'reaction_time_ms': 450, 'is_correct': True}, 
                'ts': ts_now
            },
            {
                'session_id': session_id,
                'child_id': child_id,
                'game_id': GAME_ID,
                'event_type': 'impulse_error', 
                'payload': {'reaction_time_ms': 120, 'is_correct': False}, 
                'ts': ts_now
            },
            {
                'session_id': session_id,
                'child_id': child_id,
                'game_id': GAME_ID,
                'event_type': 'game_end', 
                'payload': {'completed': True}, 
                'ts': ts_now
            }
        ]
        
        res_events = requests.post(f'{BASE_URL}/events', json={'events': events})
        if res_events.status_code != 200:
            print(f"FAILED to log events: {res_events.status_code} {res_events.text}")
            return
        print(f"Logged {len(events)} events.")
        
        # Close session
        print("3. Closing Session (Triggering Report)...")
        res_close = requests.post(f'{BASE_URL}/sessions/close', json={'session_id': session_id})
        
        if res_close.status_code != 200:
            print(f"FAILED to close session/generate report: {res_close.status_code} {res_close.text}")
            return
            
        report_data = res_close.json()
        stress_score = report_data.get('analysis', {}).get('stress_score')
        print(f"Report Generated Successfully!")
        print(f"   Stress Score: {stress_score}")
        print(f"   Analysis ID: {report_data.get('analysis', {}).get('id')}")

    except Exception as e:
        print(f"Exception: {e}")

if __name__ == '__main__':
    run_test()
