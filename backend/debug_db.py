
import os
from app.repositories.supabase_client import SupabaseRepository
from app import create_app

app = create_app()

def inspect_db():
    print("--- Database Inspection ---")
    with app.app_context():
        client = SupabaseRepository.get_client()
        
        # 1. Check Sessions (Last 10)
        print("\n1. Recent Sessions:")
        try:
            sessions = client.table('sessions')\
                .select('*')\
                .order('started_at', desc=True)\
                .limit(10)\
                .execute()
            
            for s in sessions.data:
                print(f"   - {s.get('started_at')} | Game: {s.get('game_id')} | ID: {s.get('id')} | Child: {s.get('child_id')}")
        except Exception as e:
            print(f"FAILED to fetch sessions: {e}")

        # 2. Check Analyses (Last 10)
        print("\n2. Recent Analyses:")
        try:
            analyses = client.table('analyses')\
                .select('*')\
                .order('computed_at', desc=True)\
                .limit(10)\
                .execute()
            
            for a in analyses.data:
                print(f"   - {a.get('computed_at')} | Session: {a.get('session_id')} | Score: {a.get('stress_score')} | Child: {a.get('child_id')}")
        except Exception as e:
            print(f"FAILED to fetch analyses: {e}")

        # 3. Check Events for Top Session
        if sessions.data:
            top_session_id = sessions.data[0]['id']
            print(f"\n3. Events for Session {top_session_id}:")
            try:
                events = client.table('events')\
                    .select('count', count='exact')\
                    .eq('session_id', top_session_id)\
                    .execute()
                print(f"   - Count: {events.count}")
            except Exception as e:
                print(f"FAILED to fetch events: {e}")

if __name__ == '__main__':
    inspect_db()
