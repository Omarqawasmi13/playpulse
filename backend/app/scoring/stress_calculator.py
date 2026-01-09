"""
PlayPulse - Stress Score Calculator

Rule-based stress scoring from behavioral features.
Produces a score (0-100), stress level, confidence, and human-readable explanations.
"""

from typing import Dict, List, Any, Tuple


# =========================================
# THRESHOLDS AND WEIGHTS
# =========================================

# Stress contribution weights (must sum to ~1.0)
WEIGHTS = {
    'latency': 0.20,          # Response time indicators
    'variability': 0.15,       # Behavioral inconsistency
    'decision_switching': 0.15, # Indecision
    'timeouts': 0.15,          # Non-response
    'trends': 0.15,            # Performance regression
    'accuracy': 0.10,          # Error patterns
    'abandonment': 0.10,       # Task avoidance
}

# Thresholds for each metric (calibrated for children 7-12)
THRESHOLDS = {
    # Latency thresholds (milliseconds) - Adjusted for fast-paced games
    'latency_mean_normal': 800,       # Normal < 800ms
    'latency_mean_elevated': 1200,    # Elevated > 1200ms
    'latency_mean_high': 1800,        # High > 1800ms
    
    # Variability thresholds
    'latency_cv_normal': 0.3,         # Normal variation
    'latency_cv_elevated': 0.5,       # Elevated
    'latency_cv_high': 0.7,           # High (erratic)
    
    # Decision switching
    'switch_rate_normal': 0.1,        # 10% trials with switches = normal
    'switch_rate_elevated': 0.25,     # 25% = elevated
    'switch_rate_high': 0.4,          # 40% = high
    
    # Timeout rate
    'timeout_rate_normal': 0.05,      # 5% = normal
    'timeout_rate_elevated': 0.15,    # 15% = elevated
    'timeout_rate_high': 0.25,        # 25% = high
    
    # Trend thresholds (percentage change)
    'trend_pct_normal': 10,           # 10% increase = normal
    'trend_pct_elevated': 25,         # 25% = elevated
    'trend_pct_high': 40,             # 40% = high regression
    
    # Accuracy - Stricter
    'accuracy_normal': 0.85,          # 85%+ = normal
    'accuracy_low': 0.65,             # 65-85% = concerning
    'accuracy_very_low': 0.4,         # <40% = high concern
}


def calculate_component_score(value: float, normal: float, elevated: float, high: float, 
                               inverted: bool = False) -> float:
    """
    Calculate a 0-100 component score based on thresholds.
    
    Args:
        value: The metric value
        normal: Threshold for normal (low stress)
        elevated: Threshold for elevated stress
        high: Threshold for high stress
        inverted: If True, lower values indicate more stress (e.g., accuracy)
    
    Returns:
        Score from 0 (no stress) to 100 (max stress)
    """
    if inverted:
        if value >= normal:
            return 0
        elif value >= elevated:
            return 30 + (normal - value) / (normal - elevated) * 30
        elif value >= high:
            return 60 + (elevated - value) / (elevated - high) * 30
        else:
            return min(100, 90 + (high - value) / high * 10)
    else:
        if value <= normal:
            return 0
        elif value <= elevated:
            return 30 + (value - normal) / (elevated - normal) * 30
        elif value <= high:
            return 60 + (value - elevated) / (high - elevated) * 30
        else:
            return min(100, 90 + (value - high) / high * 10)


def calculate_stress_score(features: Dict[str, Any]) -> Tuple[int, str, float, List[Dict[str, str]]]:
    """
    Calculate stress score from extracted features.
    
    Returns:
        Tuple of (stress_score, stress_level, confidence, explanations)
    """
    component_scores = {}
    explanations = []
    
    # =========================================
    # 1. Latency Component (With Impulsivity Check)
    # =========================================
    latency_mean = features.get('latency_mean', 0)
    accuracy = features.get('accuracy_rate', 1.0)
    
    # Check for Impulsivity: Fast but Wrong
    is_impulsive = (latency_mean < 1000) and (accuracy < 0.6)
    
    if is_impulsive:
        # High stress due to impulsivity
        latency_score = 90
        explanations.append({
            'category': 'Impulsivity',
            'level': 'high',
            'message': f'Responses were very fast ({latency_mean:.0f}ms) but inaccurate ({accuracy*100:.0f}%). This suggests impulsive behavior rather than mastery.'
        })
    else:
        # Standard latency scoring
        latency_score = calculate_component_score(
            latency_mean,
            THRESHOLDS['latency_mean_normal'],
            THRESHOLDS['latency_mean_elevated'],
            THRESHOLDS['latency_mean_high']
        )
        
        if latency_score >= 60:
            explanations.append({
                'category': 'Response Time',
                'level': 'elevated',
                'message': f'Response times are slower than typical ({latency_mean:.0f}ms average). This may indicate hesitation.'
            })

    component_scores['latency'] = latency_score
    

    
    # =========================================
    # 2. Variability Component
    # =========================================
    latency_cv = features.get('latency_cv', 0)
    bvi = features.get('behavioral_variability_index', 0)
    
    variability_score = calculate_component_score(
        max(latency_cv, bvi),
        THRESHOLDS['latency_cv_normal'],
        THRESHOLDS['latency_cv_elevated'],
        THRESHOLDS['latency_cv_high']
    )
    component_scores['variability'] = variability_score
    
    if variability_score >= 60:
        explanations.append({
            'category': 'Behavioral Consistency',
            'level': 'elevated',
            'message': 'Response patterns are inconsistent, alternating between fast and slow responses. This variability may indicate internal uncertainty.'
        })
    
    # =========================================
    # 3. Decision Switching Component
    # =========================================
    switch_rate = features.get('decision_switch_rate', 0)
    switch_score = calculate_component_score(
        switch_rate,
        THRESHOLDS['switch_rate_normal'],
        THRESHOLDS['switch_rate_elevated'],
        THRESHOLDS['switch_rate_high']
    )
    component_scores['decision_switching'] = switch_score
    
    if switch_score >= 60:
        explanations.append({
            'category': 'Decision Confidence',
            'level': 'elevated',
            'message': f'Frequent decision changes observed ({features.get("decision_changes_count", 0)} times). This may reflect uncertainty or second-guessing.'
        })
    
    # =========================================
    # 4. Timeout Component
    # =========================================
    timeout_rate = features.get('timeout_rate', 0)
    timeout_score = calculate_component_score(
        timeout_rate,
        THRESHOLDS['timeout_rate_normal'],
        THRESHOLDS['timeout_rate_elevated'],
        THRESHOLDS['timeout_rate_high']
    )
    component_scores['timeouts'] = timeout_score
    
    if timeout_score >= 60:
        explanations.append({
            'category': 'Task Engagement',
            'level': 'elevated',
            'message': f'Multiple timeouts occurred ({features.get("timeout_count", 0)} times). This may indicate difficulty maintaining focus or avoidance behavior.'
        })
    
    # =========================================
    # 5. Trend Component
    # =========================================
    latency_trend_pct = features.get('latency_trend_pct', 0)
    accuracy_trend = features.get('accuracy_trend', 0)
    timeout_trend = features.get('timeout_trend', 0)
    
    # Combine trend indicators
    trend_score = 0
    if latency_trend_pct > 0:
        trend_score += calculate_component_score(
            latency_trend_pct,
            THRESHOLDS['trend_pct_normal'],
            THRESHOLDS['trend_pct_elevated'],
            THRESHOLDS['trend_pct_high']
        ) * 0.5
    
    if accuracy_trend < 0:
        trend_score += min(50, abs(accuracy_trend) * 100)
    
    if timeout_trend > 0:
        trend_score += min(30, timeout_trend * 15)
    
    trend_score = min(100, trend_score)
    component_scores['trends'] = trend_score
    
    if trend_score >= 60:
        explanations.append({
            'category': 'Performance Trend',
            'level': 'elevated',
            'message': 'Performance declined over the session. Responses became slower or less accurate as the game progressed.'
        })
    
    # =========================================
    # 6. Accuracy Component
    # =========================================
    accuracy = features.get('accuracy_rate', 1.0)
    accuracy_score = calculate_component_score(
        accuracy,
        THRESHOLDS['accuracy_normal'],
        THRESHOLDS['accuracy_low'],
        THRESHOLDS['accuracy_very_low'],
        inverted=True
    )
    component_scores['accuracy'] = accuracy_score
    
    if accuracy_score >= 60:
        explanations.append({
            'category': 'Task Performance',
            'level': 'elevated',
            'message': f'Accuracy was lower than expected ({accuracy*100:.0f}%). This may indicate difficulty concentrating.'
        })
    
    # =========================================
    # 7. Abandonment Component
    # =========================================
    abandoned = features.get('task_abandoned', False)
    abandonment_score = 100 if abandoned else 0
    component_scores['abandonment'] = abandonment_score
    
    if abandoned:
        explanations.append({
            'category': 'Task Completion',
            'level': 'elevated',
            'message': 'The game was not completed. Early exit may indicate frustration or avoidance.'
        })

    # =========================================
    # 8. Game-Specific Cognitive Indicators
    # =========================================
    specific_penalty = 0
    
    # Reaction Time: Impulse Control
    impulse_errors = features.get('impulse_errors', 0)
    false_starts = features.get('false_starts', 0)
    if impulse_errors > 0 or false_starts > 0:
        penalty = (impulse_errors * 8) + (false_starts * 5) # Increased from 5/3
        specific_penalty += penalty
        if penalty >= 10:
             explanations.append({
                'category': 'Impulse Control',
                'level': 'elevated',
                'message': f'Frequent impulsive errors ({impulse_errors}) or false starts ({false_starts}) suggest high reactivity/stress.'
            })

    # Focus Tracker: Sustained Attention
    distractor_hits = features.get('distractor_hits', 0)
    tracking_lost = features.get('tracking_loss_count', 0)
    if distractor_hits > 0 or tracking_lost > 0:
        penalty = (distractor_hits * 6) + (tracking_lost * 8) # Increased from 4/5
        specific_penalty += penalty
        if penalty >= 10:
             explanations.append({
                'category': 'Sustained Attention',
                'level': 'elevated',
                'message': f'Difficulty filtering distractors ({distractor_hits}) or tracking targets ({tracking_lost}) indicates cognitive load.'
            })

    # Memory: Efficiency
    # If efficiency is very low (e.g. > 3 moves per pair), add stress
    efficiency = features.get('memory_efficiency', 0)
    if efficiency > 2.5: # Stricter threshold (was 3.0)
        penalty = (efficiency - 2.5) * 15 # Increased multiplier
        specific_penalty += penalty
        explanations.append({
            'category': 'Cognitive Efficiency',
            'level': 'moderate',
            'message': 'Inefficient search strategy observed, potentially due to anxiety or lack of focus.'
        })

    # Cap specific penalty
    specific_penalty = min(50, specific_penalty) # Increased cap from 30
    component_scores['specifics'] = specific_penalty
    
    # =========================================
    # Calculate Weighted Final Score
    # =========================================
    weighted_score = sum(
        component_scores[key] * WEIGHTS[key]
        for key in WEIGHTS.keys() if key in component_scores
    )
    
    # Add specific penalty directly
    weighted_score += component_scores.get('specifics', 0)
    
    stress_score = int(min(100, max(0, weighted_score)))
    
    # =========================================
    # Determine Stress Level
    # =========================================
    if stress_score <= 30:
        stress_level = 'Low'
    elif stress_score <= 60:
        stress_level = 'Medium'
    else:
        stress_level = 'High'
    
    # =========================================
    # Calculate Confidence - Adjusted for short games
    # =========================================
    # Confidence based on data quality
    total_trials = features.get('total_trials', 0)
    
    # Dynamic thresholds based on game length expectations
    # If we have > 8 trials, that's usually a full session for children
    if total_trials >= 8:
        base_confidence = 0.95
    elif total_trials >= 5:
        base_confidence = 0.80
    elif total_trials >= 3:
        base_confidence = 0.60
    else:
        base_confidence = 0.40
    
    # Reduce confidence for edge cases
    if abandoned:
        base_confidence *= 0.8
    
    confidence = round(min(1.0, base_confidence), 2)
    
    # =========================================
    # Add Summary Explanation
    # =========================================
    if not explanations:
        explanations.append({
            'category': 'Overall',
            'level': 'normal',
            'message': 'Behavioral patterns appear within normal range. No significant stress indicators detected.'
        })
    
    return stress_score, stress_level, confidence, explanations


def generate_report_text(stress_score: int, stress_level: str, confidence: float, 
                         explanations: List[Dict[str, str]], features: Dict[str, Any]) -> str:
    """
    Generate a human-readable report for parents.
    """
    lines = []
    
    lines.append("=" * 50)
    lines.append("PLAYPULSE BEHAVIORAL OBSERVATION REPORT")
    lines.append("=" * 50)
    lines.append("")
    lines.append("IMPORTANT DISCLAIMER:")
    lines.append("This report provides behavioral observations only.")
    lines.append("It is NOT a medical or psychological diagnosis.")
    lines.append("For concerns about your child's wellbeing, please")
    lines.append("consult a qualified healthcare professional.")
    lines.append("")
    lines.append("-" * 50)
    lines.append("")
    lines.append(f"Behavioral Stress Indicator: {stress_score}/100 ({stress_level})")
    lines.append(f"Confidence Level: {confidence*100:.0f}%")
    lines.append("")
    lines.append("-" * 50)
    lines.append("OBSERVATIONS:")
    lines.append("-" * 50)
    
    for exp in explanations:
        lines.append(f"\n• {exp['category']}: {exp['message']}")
    
    lines.append("")
    lines.append("-" * 50)
    lines.append("SESSION STATISTICS:")
    lines.append("-" * 50)
    lines.append(f"  Trials Completed: {features.get('total_trials', 0)}")
    lines.append(f"  Accuracy: {features.get('accuracy_rate', 0)*100:.1f}%")
    lines.append(f"  Average Response Time: {features.get('latency_mean', 0):.0f}ms")
    lines.append(f"  Session Duration: {features.get('session_duration_ms', 0)/1000:.1f} seconds")
    lines.append("")
    lines.append("=" * 50)
    
    return "\n".join(lines)
