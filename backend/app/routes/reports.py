"""
PlayPulse - Reports API Routes
"""

from flask import Blueprint, request, jsonify

from ..repositories import SupabaseRepository
from ..scoring import (
    calculate_comprehensive_indicators,
    format_report_for_display,
    extract_features,
    ETHICAL_DISCLAIMER,
)


reports_bp = Blueprint('reports', __name__)


@reports_bp.route('/reports/session/<session_id>', methods=['GET'])
def get_session_report(session_id: str):
    """
    Get report for a specific session.
    
    Response:
    {
        "success": true,
        "report": {
            "session_id": "uuid",
            "stress_score": 45,
            "stress_level": "Medium",
            "confidence": 0.75,
            "explanations": [...],
            "features": {...},
            "report_text": "...",
            "created_at": "..."
        }
    }
    """
    try:
        # Get analysis
        analysis = SupabaseRepository.get_session_analysis(session_id)
        
        if not analysis:
            return jsonify({
                'success': False,
                'error': 'No analysis found for this session'
            }), 404
        
        # Get parent report if available
        parent_report = SupabaseRepository.get_session_report(session_id)
        
        # Get session info
        session = SupabaseRepository.get_session(session_id)
        
        return jsonify({
            'success': True,
            'report': {
                'session_id': session_id,
                'child_id': analysis.get('child_id'),
                'game_id': session.get('game_id') if session else None,
                'session_started_at': session.get('started_at') if session else None,
                'stress_score': analysis.get('stress_score'),
                'stress_level': analysis.get('stress_level'),
                'confidence': analysis.get('confidence'),
                'explanations': analysis.get('explanations', []),
                'features': analysis.get('features', {}),
                'report_text': parent_report.get('report_text') if parent_report else None,
                'computed_at': analysis.get('computed_at'),
                'disclaimer': 'This report provides behavioral observations only. It is NOT a medical or psychological diagnosis. For concerns about your child\'s wellbeing, please consult a qualified healthcare professional.'
            }
        })
    
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500


@reports_bp.route('/reports/child/<child_id>', methods=['GET'])
def get_child_reports(child_id: str):
    """
    Get all reports for a child with optional date filtering.
    
    Query Parameters:
    - from: Start date (ISO format)
    - to: End date (ISO format)
    - limit: Maximum reports to return (default 10)
    
    Response:
    {
        "success": true,
        "child_id": "uuid",
        "reports": [...],
        "count": 5,
        "trends": {...}
    }
    """
    try:
        from_date = request.args.get('from')
        to_date = request.args.get('to')
        limit = request.args.get('limit', 10, type=int)
        
        # Get analyses
        analyses = SupabaseRepository.get_child_analyses(
            child_id=child_id,
            from_date=from_date,
            to_date=to_date,
            limit=limit
        )
        
        if not analyses:
            return jsonify({
                'success': True,
                'child_id': child_id,
                'reports': [],
                'count': 0,
                'trends': None,
                'message': 'No reports found for this child'
            })
        
        # Format reports
        reports = []
        stress_scores = []
        
        for analysis in analyses:
            session_info = analysis.get('sessions', {})
            
            report = {
                'session_id': analysis.get('session_id'),
                'game_id': session_info.get('game_id') if session_info else None,
                'session_date': session_info.get('started_at') if session_info else None,
                'stress_score': analysis.get('stress_score'),
                'stress_level': analysis.get('stress_level'),
                'confidence': analysis.get('confidence'),
                'computed_at': analysis.get('computed_at')
            }
            reports.append(report)
            stress_scores.append(analysis.get('stress_score', 0))
        
        # Calculate trends
        trends = None
        if len(stress_scores) >= 2:
            avg_score = sum(stress_scores) / len(stress_scores)
            latest_score = stress_scores[0]  # Most recent
            oldest_score = stress_scores[-1]  # Oldest in range
            
            trends = {
                'average_score': round(avg_score, 1),
                'latest_score': latest_score,
                'score_change': latest_score - oldest_score,
                'trend_direction': 'improving' if latest_score < oldest_score else 'worsening' if latest_score > oldest_score else 'stable',
                'sessions_analyzed': len(stress_scores)
            }
        
        return jsonify({
            'success': True,
            'child_id': child_id,
            'reports': reports,
            'count': len(reports),
            'trends': trends,
            'disclaimer': 'These reports provide behavioral observations only. They are NOT medical or psychological diagnoses.'
        })
    
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500


@reports_bp.route('/reports/comprehensive/<child_id>', methods=['GET'])
def get_comprehensive_report(child_id: str):
    """
    Get comprehensive behavioral assessment report for a child.
    
    This endpoint generates a multi-indicator behavioral report based on
    all available game sessions. It produces three behavioral indicators
    (Stress, Attention, Interaction) and individual game reports.
    
    Query Parameters:
    - limit: Maximum sessions per game to analyze (default 3)
    
    Response:
    {
        "success": true,
        "report": {
            "disclaimer": "...",
            "indicators": {
                "stress": {"score": 25, "level": "Low", ...},
                "attention": {"score": 45, "level": "Moderate", ...},
                "interaction": {"score": 20, "level": "Low", ...}
            },
            "summary": "...",
            "strengths": [...],
            "areas_to_explore": [...],
            "game_reports": [...]
        }
    }
    
    IMPORTANT: This report provides OBSERVATIONS only, not diagnoses.
    """
    try:
        limit = request.args.get('limit', 3, type=int)
        
        # Get all analyses for this child
        analyses = SupabaseRepository.get_child_analyses(
            child_id=child_id,
            limit=limit * 6  # Up to limit sessions per game
        )
        
        if not analyses:
            return jsonify({
                'success': False,
                'error': 'No game sessions found for this child',
                'disclaimer': ETHICAL_DISCLAIMER
            }), 404
        
        # Group features by game
        game_features = {}
        for analysis in analyses:
            session_info = analysis.get('sessions', {})
            game_id = session_info.get('game_id') if session_info else None
            
            if not game_id:
                continue
            
            # Normalize game_id
            game_id = game_id.lower().replace(' ', '_')
            
            # Get features for this session
            features = analysis.get('features', {})
            
            # If we don't have this game yet, or this is more recent, use it
            if game_id not in game_features:
                game_features[game_id] = features
            # Could aggregate multiple sessions here in future
        
        if not game_features:
            return jsonify({
                'success': False,
                'error': 'No analyzable game data found',
                'disclaimer': ETHICAL_DISCLAIMER
            }), 404
        
        # Calculate comprehensive indicators
        report = calculate_comprehensive_indicators(game_features)
        
        # Format for JSON response
        formatted_report = format_report_for_display(report)
        
        return jsonify({
            'success': True,
            'child_id': child_id,
            'games_analyzed': len(game_features),
            'report': formatted_report
        })
    
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e),
            'disclaimer': ETHICAL_DISCLAIMER
        }), 500
