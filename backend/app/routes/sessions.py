"""
PlayPulse - Sessions API Routes
"""

from flask import Blueprint, request, jsonify
import uuid

from ..repositories import SupabaseRepository
from ..scoring import extract_features, calculate_stress_score, generate_report_text, generate_ai_report


sessions_bp = Blueprint('sessions', __name__)


@sessions_bp.route('/sessions/start', methods=['POST'])
def start_session():
    """
    Start a new game session.
    
    Request Body:
    {
        "game_id": "shape_matcher",
        "child_id": "optional-uuid",  // Optional, generated if not provided
        "metadata": {}  // Optional
    }
    
    Response:
    {
        "success": true,
        "session_id": "uuid",
        "child_id": "uuid"
    }
    """
    try:
        data = request.get_json() or {}
        
        game_id = data.get('game_id')
        if not game_id:
            return jsonify({
                'success': False,
                'error': 'game_id is required'
            }), 400
        
        # Validate game_id
        valid_games = ['shape_matcher', 'memory_cards', 'color_sort', 'reaction_time', 'pattern_memory', 'focus_tracker']
        if game_id not in valid_games:
            return jsonify({
                'success': False,
                'error': f'Invalid game_id. Must be one of: {valid_games}'
            }), 400
        
        # Use provided child_id or generate new one
        child_id = data.get('child_id') or str(uuid.uuid4())
        metadata = data.get('metadata', {})
        
        # Create session
        session = SupabaseRepository.create_session(
            child_id=child_id,
            game_id=game_id,
            metadata=metadata
        )
        
        if not session:
            return jsonify({
                'success': False,
                'error': 'Failed to create session'
            }), 500
        
        return jsonify({
            'success': True,
            'session_id': session['id'],
            'child_id': child_id,
            'game_id': game_id
        })
    
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500


@sessions_bp.route('/sessions/close', methods=['POST'])
def close_session():
    """
    Close a session and trigger analysis.
    
    This endpoint:
    1. Marks the session as ended
    2. Fetches all session events
    3. Extracts behavioral features
    4. Calculates stress score
    5. Stores analysis and report
    
    Request Body:
    {
        "session_id": "uuid"
    }
    
    Response:
    {
        "success": true,
        "analysis": {
            "stress_score": 45,
            "stress_level": "Medium",
            "confidence": 0.75,
            "explanations": [...]
        }
    }
    """
    try:
        data = request.get_json() or {}
        
        session_id = data.get('session_id')
        if not session_id:
            return jsonify({
                'success': False,
                'error': 'session_id is required'
            }), 400
        
        # Get session
        session = SupabaseRepository.get_session(session_id)
        if not session:
            return jsonify({
                'success': False,
                'error': 'Session not found'
            }), 404
        
        # Close session
        SupabaseRepository.close_session(session_id)
        
        # Get all events for the session
        events = SupabaseRepository.get_session_events(session_id)
        
        if not events:
            return jsonify({
                'success': False,
                'error': 'No events found for session'
            }), 400
        
        # Extract features
        features = extract_features(events)
        
        # Calculate stress score
        stress_score, stress_level, confidence, explanations = calculate_stress_score(features)
        
        # Store analysis
        child_id = session['child_id']
        analysis = SupabaseRepository.create_analysis(
            session_id=session_id,
            child_id=child_id,
            features=features,
            stress_score=stress_score,
            stress_level=stress_level,
            confidence=confidence,
            explanations=explanations
        )
        
        # Generate parent report
        # Try AI generation first
        game_name = session.get('game_id', 'Unknown Game').replace('_', ' ').title()
        ai_report_text = generate_ai_report(features, game_name)
        
        # Rule-based fallback (always generate for logging/comparison or fallback)
        rule_based_text = generate_report_text(
            stress_score=stress_score,
            stress_level=stress_level,
            confidence=confidence,
            explanations=explanations,
            features=features
        )
        
        # Use AI report if available, otherwise fallback
        report_text = ai_report_text if ai_report_text else rule_based_text
        
        # Store report
        if analysis:
            SupabaseRepository.create_parent_report(
                child_id=child_id,
                session_id=session_id,
                analysis_id=analysis['id'],
                report_text=report_text,
                report_data={
                    'stress_score': stress_score,
                    'stress_level': stress_level,
                    'confidence': confidence,
                    'explanations': explanations,
                    'features': features
                }
            )
        
        return jsonify({
            'success': True,
            'analysis': {
                'id': analysis['id'] if analysis else None,
                'stress_score': stress_score,
                'stress_level': stress_level,
                'confidence': confidence,
                'explanations': explanations,
                'features': features
            }
        })
    
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500
