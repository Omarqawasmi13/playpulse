
import os
import json
from app.repositories.supabase_client import SupabaseRepository
from app.scoring import extract_features, calculate_stress_score
from app import create_app

app = create_app()

SESSION_ID = 'de44fce1-5e69-41f4-811b-84618b53c24a'  # The failing session

def debug_crash():
    print(f"--- Debugging Crash for Session {SESSION_ID} ---")
    with app.app_context():
        # 1. Fetch Events
        print("1. Fetching Events...")
        events = SupabaseRepository.get_session_events(SESSION_ID)
        print(f"   Fetched {len(events)} events.")
        
        # 2. Extract Features
        print("2. Extracting Features...")
        try:
            features = extract_features(events)
            print("   Features extracted successfully:")
            print(json.dumps(features, indent=2))
        except Exception as e:
            print(f"FAILED in extract_features: {e}")
            import traceback
            traceback.print_exc()
            return

        # 3. Calculate Stress Score
        print("3. Calculating Stress Score...")
        try:
            score, level, conf, explanations = calculate_stress_score(features)
            print(f"   Score: {score}, Level: {level}")
        except Exception as e:
            print(f"FAILED in calculate_stress_score: {e}")
            import traceback
            traceback.print_exc()
            return

        print("--- No Crash Detected locally ---")

if __name__ == '__main__':
    debug_crash()
