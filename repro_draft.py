
import requests
import json
import time
import uuid

BASE_URL = 'http://localhost:5000/api'

def run_test():
    print("1. Starting Session...")
    try:
        res = requests.post(f'{BASE_URL}/sessions/start', json={
            'game_id': 'reaction_time',
            'child_id': str(uuid.uuid4())
        })
        print(f"Start Status: {res.status_code}")
        if res.status_code != 200:
            print(res.text)
            return
        
        data = res.json()
        session_id = data['session_id']
        child_id = data['child_id']
        print(f"Session ID: {session_id}")
        
    except Exception as e:
        print(f"Failed to connect: {e}")
        return

    # Simulate events
    events = [
        # Some correct taps
        {'event_type': 'correct_tap', 'payload': {'reaction_time_ms': 450, 'is_correct': True}, 'ts': '2024-01-01T12:00:01.000'},
        {'event_type': 'correct_tap', 'payload': {'reaction_time_ms': 380, 'is_correct': True}, 'ts': '2024-01-01T12:00:02.000'},
        {'event_type': 'correct_tap', 'payload': {'reaction_time_ms': 500, 'is_correct': True}, 'ts': '2024-01-01T12:00:03.000'},
        # One impulse error
        {'event_type': 'impulse_error', 'payload': {'reaction_time_ms': 120, 'is_correct': False}, 'ts': '2024-01-01T12:00:04.000'},
        # Game end
        {'event_type': 'game_end', 'payload': {'completed': True}, 'ts': '2024-01-01T12:00:05.000'}
    ]
    
    # Needs to insert events into DB event table?
    # The frontend usually uses an event queue that posts to /events.
    # Let's see if there is an /events endpoint.
    # Checking sessions.py... close_session fetches events from DB.
    # So we MUST post events first.
    
    print("2. Logging Events...")
    # Does the API have an event logging endpoint?
    # I recall seeing events_bp in __init__.py.
    # Let's assume /events/batch or similar.
    # Wait, I need to check the route for events.
    # I will guess /events or /events/batch. I'll inspect events.py quickly or just try /events.
    
    # Assuming /events exists and accepts a list or single.
    # Or maybe the frontend uses supabase client directly?
    # The SupabaseRepository suggests backend access.
    # The JS code uses PlayPulseAPI.logEvent. 
    # Let's assume there is an endpoint.
    pass

if __name__ == '__main__':
    run_test()
