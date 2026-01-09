"""
PlayPulse - Events API Routes
"""

from flask import Blueprint, request, jsonify

from ..repositories import SupabaseRepository


events_bp = Blueprint('events', __name__)


@events_bp.route('/events', methods=['POST'])
def log_events():
    """
    Log gameplay events (single or batch).
    
    Request Body (single event):
    {
        "ts": "2026-01-03T08:25:00.123Z",
        "child_id": "uuid",
        "session_id": "uuid",
        "game_id": "shape_matcher",
        "trial_id": "trial_001",
        "event_type": "option_selected",
        "payload": {...}
    }
    
    Request Body (batch):
    {
        "events": [
            {...event1...},
            {...event2...}
        ]
    }
    
    Response:
    {
        "success": true,
        "events_logged": 5
    }
    """
    try:
        data = request.get_json() or {}
        
        # Handle both single event and batch
        if 'events' in data:
            events = data['events']
        else:
            events = [data]
        
        if not events:
            return jsonify({
                'success': False,
                'error': 'No events provided'
            }), 400
        
        # Validate events
        required_fields = ['session_id', 'child_id', 'game_id', 'event_type', 'ts']
        
        for i, event in enumerate(events):
            missing = [f for f in required_fields if not event.get(f)]
            if missing:
                return jsonify({
                    'success': False,
                    'error': f'Event {i}: missing required fields: {missing}'
                }), 400
        
        # Insert events
        if len(events) == 1:
            result = SupabaseRepository.insert_event(events[0])
            logged_count = 1 if result else 0
        else:
            result = SupabaseRepository.insert_events_batch(events)
            logged_count = len(result) if result else 0
        
        return jsonify({
            'success': True,
            'events_logged': logged_count
        })
    
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500


@events_bp.route('/events/<session_id>', methods=['GET'])
def get_session_events(session_id: str):
    """
    Get all events for a session (for debugging/admin).
    
    Response:
    {
        "success": true,
        "events": [...],
        "count": 25
    }
    """
    try:
        events = SupabaseRepository.get_session_events(session_id)
        
        return jsonify({
            'success': True,
            'events': events,
            'count': len(events)
        })
    
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500
