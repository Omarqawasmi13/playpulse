
import requests
import json
import uuid
import time

BASE_URL = 'http://localhost:5000/api'

# Imitate app.js generateUUID
def generate_uuid():
    return str(uuid.uuid4())

# Imitate reaction.js Game Config
REACTION_CONFIG = {
    'totalRounds': 5,
    'difficulty': 1
}

def run_simulation():
    print("--- Starting Frontend Simulation (V2) ---")
    
    # 1. Imitate getChildId() from localStorage
    # Let's generate a FRESH one to simulate a new user/child
    child_id = generate_uuid()
    print(f"1. Generated Child ID: {child_id}")
    
    # 2. Start Session (reaction_time)
    print("2. Starting Session (reaction_time)...")
    try:
        res = requests.post(f'{BASE_URL}/sessions/start', json={
            'game_id': 'reaction_time',
            'child_id': child_id,
            'metadata': {}
        })
        
        if res.status_code != 200:
            print(f"FAILED to start session: {res.status_code} {res.text}")
            return
            
        data = res.json()
        session_id = data['session_id']
        print(f"   Session ID: {session_id}")
        
    except Exception as e:
        print(f"EXCEPTION at start: {e}")
        return

    # 3. Log Events (Imitating reaction.js flow)
    print("3. Logging Events...")
    
    events = []
    ts_now = "2024-01-01T12:00:00.000Z"
    
    # game_start
    events.append({
        'ts': ts_now,
        'child_id': child_id,
        'session_id': session_id,
        'game_id': 'reaction_time',
        'event_type': 'game_start',
        'payload': {
            'total_rounds': 5,
            'config': REACTION_CONFIG
        }
    })
    
    # correct_tap
    events.append({
        'ts': ts_now,
        'child_id': child_id,
        'session_id': session_id,
        'game_id': 'reaction_time',
        'event_type': 'correct_tap',
        'payload': {
            'target_type': 'green',
            'round': 1,
            'is_correct': True,
            'reaction_time_ms': 400
        }
    })
    
    # game_end
    events.append({
        'ts': ts_now,
        'child_id': child_id,
        'session_id': session_id,
        'game_id': 'reaction_time',
        'event_type': 'game_end',
        'payload': {
            'total_rounds': 5,
            'correct_count': 1,
            'error_count': 0,
            'avg_reaction_time': 400,
            'completed': True
        }
    })
    
    # Send batch
    res_log = requests.post(f'{BASE_URL}/events', json={'events': events})
    if res_log.status_code != 200:
        print(f"FAILED to log events: {res_log.text}")
    else:
        print(f"   Logged {len(events)} events.")
        
    # 4. Close Session
    print("4. Closing Session...")
    res_close = requests.post(f'{BASE_URL}/sessions/close', json={'session_id': session_id})
    
    if res_close.status_code != 200:
        print(f"FAILED to close: {res_close.status_code} {res_close.text}")
        return
    
    analysis = res_close.json().get('analysis', {})
    print(f"   Analysis Created: ID={analysis.get('id')}, Score={analysis.get('stress_score')}")
    
    # 5. Fetch Reports (Imitating dashboard.html)
    print("5. Fetching Reports for Child...")
    res_reports = requests.get(f'{BASE_URL}/reports/child/{child_id}')
    data_reports = res_reports.json()
    
    if not data_reports.get('success'):
         print(f"FAILED to fetch reports: {data_reports}")
    else:
        reports = data_reports.get('reports', [])
        print(f"   Found {len(reports)} reports.")
        for r in reports:
            # Check game name structure
            gid = r.get('game_id')  # should be at root
            print(f"   - Report: Date={r.get('session_date')}, GameID={gid}, Score={r.get('stress_score')}")
            
    print("--- Simulation Complete ---")

if __name__ == '__main__':
    run_simulation()
