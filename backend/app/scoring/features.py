"""
PlayPulse - Feature Extraction Module

Extracts 20+ behavioral features from gameplay events for stress analysis.
"""

from typing import Dict, List, Any, Optional
from datetime import datetime
import statistics


def parse_timestamp(ts: str) -> datetime:
    """Parse ISO timestamp string to datetime object."""
    # Handle various ISO formats
    if ts.endswith('Z'):
        ts = ts[:-1] + '+00:00'
    try:
        return datetime.fromisoformat(ts)
    except ValueError:
        # Fallback for different formats
        return datetime.strptime(ts[:23], '%Y-%m-%dT%H:%M:%S.%f')


def extract_features(events: List[Dict[str, Any]]) -> Dict[str, Any]:
    """
    Extract behavioral features from a list of gameplay events.
    
    Returns a dictionary of 20+ features for stress analysis.
    """
    features = {}
    
    # Sort events by timestamp
    sorted_events = sorted(events, key=lambda e: e.get('ts', ''))
    
    # =========================================
    # 1. Basic Session Metrics
    # =========================================
    features['total_events'] = len(events)
    features['total_trials'] = len(set(e.get('trial_id') for e in events if e.get('trial_id')))
    
    # Session duration
    if len(sorted_events) >= 2:
        start_time = parse_timestamp(sorted_events[0]['ts'])
        end_time = parse_timestamp(sorted_events[-1]['ts'])
        features['session_duration_ms'] = (end_time - start_time).total_seconds() * 1000
    else:
        features['session_duration_ms'] = 0
    
    # =========================================
    # 2. Response Latency Metrics
    # =========================================
    # =========================================
    # 2. Response Latency Metrics
    # =========================================
    response_times = []
    for event in events:
        etype = event.get('event_type')
        payload = event.get('payload', {})
        val = None
        
        # Standard Choice Games & Color Sort
        if etype in ['option_selected', 'item_sorted']:
            val = payload.get('response_time_ms')
            
        # Reaction Game
        elif etype in ['correct_tap', 'impulse_error']:
             val = payload.get('reaction_time_ms')

        # Pattern Memory
        elif etype == 'tile_tap':
            val = payload.get('hesitation_ms')

        # Add only if it's a valid number
        if val is not None and isinstance(val, (int, float)):
            response_times.append(val)
    
    if response_times:
        features['latency_mean'] = statistics.mean(response_times)
        features['latency_median'] = statistics.median(response_times)
        features['latency_min'] = min(response_times)
        features['latency_max'] = max(response_times)
        if len(response_times) > 1:
            features['latency_std'] = statistics.stdev(response_times)
            features['latency_cv'] = features['latency_std'] / features['latency_mean'] if features['latency_mean'] > 0 else 0
        else:
            features['latency_std'] = 0
            features['latency_cv'] = 0
    else:
        # Fallback: Estimate latency from session duration / trials
        # This covers Memory Cards and Focus Tracker (avg time per sample/event)
        if features['total_trials'] > 0 and features.get('session_duration_ms', 0) > 0:
            estimated_latency = features['session_duration_ms'] / features['total_trials']
            features['latency_mean'] = estimated_latency
            features['latency_median'] = estimated_latency
            features['latency_min'] = estimated_latency
            features['latency_max'] = estimated_latency
            features['latency_std'] = 0
            features['latency_cv'] = 0
        else:
            features['latency_mean'] = 0
            features['latency_median'] = 0
            features['latency_min'] = 0
            features['latency_max'] = 0
            features['latency_std'] = 0
            features['latency_cv'] = 0
    
    # =========================================
    # 3. Decision Switching Metrics
    # =========================================
    decision_changes = [e for e in events if e.get('event_type') == 'decision_changed']
    features['decision_changes_count'] = len(decision_changes)
    
    if features['total_trials'] > 0:
        features['decision_switch_rate'] = len(decision_changes) / features['total_trials']
    else:
        features['decision_switch_rate'] = 0
    
    # =========================================
    # 4. Timeout and Abandonment Metrics
    # =========================================
    timeouts = [e for e in events if e.get('event_type') == 'timeout']
    features['timeout_count'] = len(timeouts)
    
    if features['total_trials'] > 0:
        features['timeout_rate'] = len(timeouts) / features['total_trials']
    else:
        features['timeout_rate'] = 0
    
    # Task abandonment
    abandonment_events = [e for e in events if e.get('event_type') == 'task_abandoned']
    features['task_abandoned'] = len(abandonment_events) > 0
    features['task_abandonment_count'] = len(abandonment_events)
    
    # =========================================
    # 5. Accuracy Metrics
    # =========================================
    # Consolidate all "answer" events
    selections = []
    
    for e in events:
        etype = e.get('event_type')
        payload = e.get('payload', {})
        
        # Standard & Color Sort
        if etype in ['option_selected', 'item_sorted']:
            selections.append(payload.get('is_correct', False))
            
        # Pattern Memory
        elif etype == 'tile_tap':
            selections.append(payload.get('is_correct', False))
            
        # Memory Cards
        elif etype == 'match_found':
            selections.append(True)
        elif etype == 'match_failed':
            selections.append(False)
            
        # Reaction Time (Impulses are errors)
        elif etype == 'impulse_error':
            selections.append(False)
        elif etype == 'correct_tap':
            selections.append(True)
        elif etype == 'missed_target':
            selections.append(False)
            
        # Focus Tracker (Off target during sampling is mostly implicitly handled, but we can't map continuous tracking to discrete 'selections' easily. 
        # We rely on specific features for Focus.)

    correct_count = sum(1 for s in selections if s)
    total_selections = len(selections)
    
    if total_selections > 0:
        features['accuracy_rate'] = correct_count / total_selections
    else:
        # Fallback for Focus Tracker: Check for game_end event with focus_percent
        game_end = next((e for e in events if e.get('event_type') == 'game_end'), None)
        if game_end and 'focus_percent' in game_end.get('payload', {}):
             features['accuracy_rate'] = game_end['payload']['focus_percent'] / 100.0
        else:
             features['accuracy_rate'] = 0
    
    features['correct_responses'] = correct_count
    features['incorrect_responses'] = total_selections - correct_count
    
    # =========================================
    # 6. Hover Behavior Metrics
    # =========================================
    hovers = [e for e in events if e.get('event_type') == 'option_hover']
    features['hover_count'] = len(hovers)
    
    if features['total_trials'] > 0:
        features['hovers_per_trial'] = len(hovers) / features['total_trials']
    else:
        features['hovers_per_trial'] = 0
    
    # =========================================
    # 7. Pause Detection
    # =========================================
    pauses = [e for e in events if e.get('event_type') == 'pause_detected']
    features['pause_count'] = len(pauses)
    
    pause_durations = [e.get('payload', {}).get('pause_duration_ms', 0) for e in pauses]
    if pause_durations:
        features['total_pause_duration_ms'] = sum(pause_durations)
        features['avg_pause_duration_ms'] = statistics.mean(pause_durations)
    else:
        features['total_pause_duration_ms'] = 0
        features['avg_pause_duration_ms'] = 0
    
    # =========================================
    # 8. Trend Analysis (First Half vs Second Half)
    # =========================================
    if len(response_times) >= 4:
        mid_point = len(response_times) // 2
        first_half = response_times[:mid_point]
        second_half = response_times[mid_point:]
        
        first_half_mean = statistics.mean(first_half)
        second_half_mean = statistics.mean(second_half)
        
        features['latency_trend'] = second_half_mean - first_half_mean
        features['latency_trend_pct'] = ((second_half_mean - first_half_mean) / first_half_mean * 100) if first_half_mean > 0 else 0
    else:
        features['latency_trend'] = 0
        features['latency_trend_pct'] = 0
    
    # Accuracy trend
    if len(selections) >= 4:
        mid_point = len(selections) // 2
        first_half_acc = sum(1 for s in selections[:mid_point] if s) / mid_point
        second_half_acc = sum(1 for s in selections[mid_point:] if s) / (len(selections) - mid_point)
        
        features['accuracy_trend'] = second_half_acc - first_half_acc
    else:
        features['accuracy_trend'] = 0
    
    # =========================================
    # 9. Timeout Trend (First Half vs Second Half)
    # =========================================
    trial_ids = [e.get('trial_id') for e in events if e.get('trial_id')]
    unique_trials = list(dict.fromkeys(trial_ids))  # Preserve order
    
    if len(unique_trials) >= 4:
        mid_point = len(unique_trials) // 2
        first_half_trials = set(unique_trials[:mid_point])
        second_half_trials = set(unique_trials[mid_point:])
        
        first_half_timeouts = sum(1 for e in timeouts if e.get('trial_id') in first_half_trials)
        second_half_timeouts = sum(1 for e in timeouts if e.get('trial_id') in second_half_trials)
        
        features['timeout_trend'] = second_half_timeouts - first_half_timeouts
    else:
        features['timeout_trend'] = 0
    
    # =========================================
    # 10. Behavioral Variability Index
    # =========================================
    # Composite score of variability across metrics
    variability_components = []
    
    if features['latency_cv'] > 0:
        variability_components.append(min(features['latency_cv'], 1.0))
    
    if features['decision_switch_rate'] > 0:
        variability_components.append(min(features['decision_switch_rate'], 1.0))
    
    if variability_components:
        features['behavioral_variability_index'] = statistics.mean(variability_components)
    else:
        features['behavioral_variability_index'] = 0
    
    # =========================================
    # 11. Game-Specific Metrics
    # =========================================
    
    # Reaction Time Game
    features['impulse_errors'] = sum(1 for e in events if e.get('event_type') == 'impulse_error')
    features['false_starts'] = sum(1 for e in events if e.get('event_type') == 'false_start')
    features['correct_ignores'] = sum(1 for e in events if e.get('event_type') == 'correct_ignore')
    features['missed_targets'] = sum(1 for e in events if e.get('event_type') == 'missed_target')
    
    # Memory Game
    match_events = [e for e in events if e.get('event_type') == 'match_found']
    if match_events:
        features['total_pairs_found'] = max(e.get('payload', {}).get('pairs_found', 0) for e in match_events)
        features['total_moves'] = max(e.get('payload', {}).get('moves_so_far', 0) for e in match_events)
        if features['total_moves'] > 0:
            features['memory_efficiency'] = features['total_pairs_found'] / features['total_moves']
        else:
            features['memory_efficiency'] = 0
    else:
        features['memory_efficiency'] = 0
        
    # Focus Tracker
    features['distractor_hits'] = sum(1 for e in events if e.get('event_type') == 'distractor_hit')
    features['tracking_loss_count'] = sum(1 for e in events if e.get('event_type') == 'tracking_lost')
    
    return features


def get_feature_descriptions() -> Dict[str, str]:
    """Return human-readable descriptions for each feature."""
    return {
        'total_events': 'Total number of events recorded',
        'total_trials': 'Number of trials/rounds completed',
        'session_duration_ms': 'Total session duration in milliseconds',
        'latency_mean': 'Average response time (ms)',
        'latency_median': 'Median response time (ms)',
        'latency_min': 'Fastest response time (ms)',
        'latency_max': 'Slowest response time (ms)',
        'latency_std': 'Response time variability (standard deviation)',
        'latency_cv': 'Response time coefficient of variation',
        'decision_changes_count': 'Number of times answer was changed',
        'decision_switch_rate': 'Rate of changing decisions per trial',
        'timeout_count': 'Number of timeouts (no response)',
        'timeout_rate': 'Percentage of trials with timeouts',
        'task_abandoned': 'Whether the game was abandoned early',
        'task_abandonment_count': 'Number of abandonment events',
        'accuracy_rate': 'Percentage of correct responses',
        'correct_responses': 'Number of correct answers',
        'incorrect_responses': 'Number of incorrect answers',
        'hover_count': 'Total hover interactions',
        'hovers_per_trial': 'Average hovers per trial (hesitation indicator)',
        'pause_count': 'Number of detected pauses',
        'total_pause_duration_ms': 'Total time spent paused',
        'avg_pause_duration_ms': 'Average pause duration',
        'latency_trend': 'Change in response time (first vs second half)',
        'latency_trend_pct': 'Percentage change in response time over session',
        'accuracy_trend': 'Change in accuracy (first vs second half)',
        'timeout_trend': 'Change in timeouts (first vs second half)',
        'behavioral_variability_index': 'Overall behavioral inconsistency score',
    }
