"""
PlayPulse - Behavioral Indicators Calculator

Multi-indicator behavioral assessment system.
Produces three indicators (Stress, Attention, Interaction) with ethical safeguards.

CRITICAL: This module produces OBSERVATIONS only, NOT diagnoses.
"""

from typing import Dict, List, Any, Tuple
from dataclasses import dataclass
from enum import Enum


# =========================================
# CONSTANTS & CONFIGURATION
# =========================================

class IndicatorLevel(Enum):
    LOW = "Low"
    MODERATE = "Moderate"
    HIGH = "High"


@dataclass
class IndicatorResult:
    """Result for a single behavioral indicator."""
    score: int  # 0-100 raw score
    level: IndicatorLevel
    observations: List[str]
    strengths: List[str]


@dataclass
class GameReport:
    """Individual game behavioral report."""
    game_id: str
    game_name: str
    description: str
    performance: Dict[str, Any]
    strengths: List[str]
    observations: List[str]
    stress_contribution: int
    attention_contribution: int
    interaction_contribution: int


@dataclass
class ComprehensiveReport:
    """Complete behavioral assessment report."""
    stress_indicator: IndicatorResult
    attention_indicator: IndicatorResult
    interaction_indicator: IndicatorResult
    game_reports: List[GameReport]
    overall_summary: str
    overall_strengths: List[str]
    areas_to_explore: List[str]
    disclaimer: str


# Game names for display
GAME_NAMES = {
    'shape_matcher': 'Shape Matcher',
    'memory_cards': 'Memory Cards',
    'color_sort': 'Color Sort',
    'reaction_time': 'Reaction Time',
    'pattern_memory': 'Pattern Memory',
    'focus_tracker': 'Focus Tracker',
}

# Game descriptions
GAME_DESCRIPTIONS = {
    'shape_matcher': 'Visual pattern matching and decision-making speed',
    'memory_cards': 'Short-term memory and recall efficiency',
    'color_sort': 'Cognitive flexibility and rule adaptation',
    'reaction_time': 'Impulse control and response timing',
    'pattern_memory': 'Sequence memory and attention to patterns',
    'focus_tracker': 'Sustained attention and distraction resistance',
}

# Game contribution weights (normalized so no game exceeds 30% of any indicator)
# Weights are per-indicator and should sum to 1.0 across all games per indicator
GAME_WEIGHTS = {
    'shape_matcher': {'stress': 0.15, 'attention': 0.20, 'interaction': 0.25},
    'memory_cards': {'stress': 0.10, 'attention': 0.25, 'interaction': 0.15},
    'color_sort': {'stress': 0.20, 'attention': 0.15, 'interaction': 0.30},
    'reaction_time': {'stress': 0.25, 'attention': 0.25, 'interaction': 0.05},
    'pattern_memory': {'stress': 0.15, 'attention': 0.10, 'interaction': 0.15},
    'focus_tracker': {'stress': 0.15, 'attention': 0.05, 'interaction': 0.10},
}

# Ethical disclaimer - ALWAYS included
ETHICAL_DISCLAIMER = """
⚠️ IMPORTANT DISCLAIMER

This report provides behavioral OBSERVATIONS only. It is NOT a medical, 
psychological, or developmental diagnosis.

These observations are meant to highlight patterns that may be worth 
discussing with qualified professionals (such as pediatricians, child 
psychologists, or educational specialists) if you have concerns.

PlayPulse does NOT diagnose conditions, recommend treatments, or 
replace professional evaluation. Every child develops differently, 
and variations in game performance are normal.
"""


# =========================================
# METRIC THRESHOLDS
# =========================================

THRESHOLDS = {
    # Stress-related
    'hesitation_normal_ms': 800,
    'hesitation_elevated_ms': 1500,
    'hesitation_high_ms': 2500,
    'performance_decline_normal': 10,
    'performance_decline_elevated': 30,
    'error_after_correct_normal': 0.15,
    'error_after_correct_elevated': 0.35,
    
    # Attention-related
    'variability_cv_normal': 0.3,
    'variability_cv_elevated': 0.6,
    'timeout_rate_normal': 0.05,
    'timeout_rate_elevated': 0.20,
    'distractor_hits_normal': 1,
    'distractor_hits_elevated': 4,
    'tracking_accuracy_normal': 0.90,
    'tracking_accuracy_elevated': 0.70,
    
    # Interaction-related
    'rule_switch_errors_normal': 2,
    'rule_switch_errors_elevated': 4,
    'pattern_rigidity_normal': 0.2,
    'pattern_rigidity_elevated': 0.5,
}


# =========================================
# SCORING FUNCTIONS
# =========================================

def calculate_component_score(value: float, normal: float, elevated: float, 
                               high: float = None, inverted: bool = False) -> int:
    """
    Calculate a 0-100 component score based on thresholds.
    
    Args:
        value: The metric value
        normal: Threshold for normal (low indicator)
        elevated: Threshold for elevated indicator
        high: Optional threshold for high indicator (defaults to elevated * 1.5)
        inverted: If True, lower values indicate higher scores
    
    Returns:
        Score from 0 (minimal) to 100 (maximum)
    """
    if high is None:
        high = elevated * 1.5
    
    if inverted:
        if value >= normal:
            return 0
        elif value >= elevated:
            progress = (normal - value) / (normal - elevated)
            return int(30 + progress * 30)
        elif value >= high:
            progress = (elevated - value) / (elevated - high)
            return int(60 + progress * 30)
        else:
            return min(100, 90)
    else:
        if value <= normal:
            return 0
        elif value <= elevated:
            progress = (value - normal) / (elevated - normal)
            return int(30 + progress * 30)
        elif value <= high:
            progress = (value - elevated) / (high - elevated)
            return int(60 + progress * 30)
        else:
            return min(100, 90)


def get_level_from_score(score: int) -> IndicatorLevel:
    """Convert numeric score to indicator level."""
    if score <= 30:
        return IndicatorLevel.LOW
    elif score <= 60:
        return IndicatorLevel.MODERATE
    else:
        return IndicatorLevel.HIGH


# =========================================
# GAME-SPECIFIC ANALYSIS
# =========================================

def analyze_shape_matcher(features: Dict[str, Any]) -> GameReport:
    """Analyze Shape Matcher game performance."""
    stress_score = 0
    attention_score = 0
    interaction_score = 0
    strengths = []
    observations = []
    
    accuracy = features.get('accuracy_rate', 1.0)
    latency_mean = features.get('latency_mean', 0)
    decision_changes = features.get('decision_changes_count', 0)
    total_trials = features.get('total_trials', 0)
    
    # Stress: hesitation patterns
    if latency_mean > THRESHOLDS['hesitation_elevated_ms']:
        stress_score += 40
        observations.append("Response times showed some hesitation")
    elif latency_mean > THRESHOLDS['hesitation_normal_ms']:
        stress_score += 20
    else:
        strengths.append("Quick decision-making")
    
    # Attention: consistency
    latency_cv = features.get('latency_cv', 0)
    if latency_cv > THRESHOLDS['variability_cv_elevated']:
        attention_score += 50
        observations.append("Variable response timing between trials")
    elif latency_cv > THRESHOLDS['variability_cv_normal']:
        attention_score += 25
    else:
        strengths.append("Consistent response patterns")
    
    # Interaction: decision confidence
    switch_rate = decision_changes / max(1, total_trials)
    if switch_rate > 0.3:
        interaction_score += 40
        observations.append("Frequent decision changes observed")
    elif switch_rate > 0.15:
        interaction_score += 20
    else:
        strengths.append("Confident decision-making")
    
    # Accuracy bonus/penalty
    if accuracy >= 0.90:
        strengths.append("Excellent visual recognition")
    elif accuracy < 0.70:
        stress_score += 20
        observations.append("Some difficulty with visual matching")
    
    return GameReport(
        game_id='shape_matcher',
        game_name=GAME_NAMES['shape_matcher'],
        description=GAME_DESCRIPTIONS['shape_matcher'],
        performance={
            'accuracy': f"{accuracy * 100:.0f}%",
            'avg_response': f"{latency_mean:.0f}ms",
            'trials_completed': total_trials,
            'decision_changes': decision_changes,
        },
        strengths=strengths,
        observations=observations,
        stress_contribution=min(100, stress_score),
        attention_contribution=min(100, attention_score),
        interaction_contribution=min(100, interaction_score),
    )


def analyze_memory_cards(features: Dict[str, Any]) -> GameReport:
    """Analyze Memory Cards game performance."""
    stress_score = 0
    attention_score = 0
    interaction_score = 0
    strengths = []
    observations = []
    
    pairs_found = features.get('total_pairs_found', 0)
    total_moves = features.get('total_moves', 0)
    efficiency = features.get('memory_efficiency', 0)
    duration = features.get('session_duration_ms', 0)
    
    # Calculate efficiency (moves per pair)
    if pairs_found > 0:
        moves_per_pair = total_moves / pairs_found
    else:
        moves_per_pair = 0
    
    # Attention: memory efficiency
    if moves_per_pair > 3.5:
        attention_score += 50
        observations.append("Required multiple attempts to find matches")
    elif moves_per_pair > 2.5:
        attention_score += 25
    else:
        strengths.append("Strong short-term memory")
    
    # Stress: performance pressure
    if efficiency > 3.0:
        stress_score += 30
    
    # Interaction: search strategy
    if moves_per_pair < 2.2:
        strengths.append("Efficient search strategy")
        interaction_score += 0
    elif moves_per_pair > 3.0:
        interaction_score += 30
        observations.append("Search strategy could be more systematic")
    
    return GameReport(
        game_id='memory_cards',
        game_name=GAME_NAMES['memory_cards'],
        description=GAME_DESCRIPTIONS['memory_cards'],
        performance={
            'pairs_found': pairs_found,
            'total_moves': total_moves,
            'efficiency': f"{moves_per_pair:.1f} moves/pair",
            'duration': f"{duration / 1000:.0f}s",
        },
        strengths=strengths,
        observations=observations,
        stress_contribution=min(100, stress_score),
        attention_contribution=min(100, attention_score),
        interaction_contribution=min(100, interaction_score),
    )


def analyze_color_sort(features: Dict[str, Any]) -> GameReport:
    """Analyze Color Sort game performance."""
    stress_score = 0
    attention_score = 0
    interaction_score = 0
    strengths = []
    observations = []
    
    accuracy = features.get('accuracy_rate', 1.0)
    rule_switch_errors = features.get('rule_switch_errors', 0)
    total_items = features.get('total_trials', 0)
    
    # Interaction: rule adaptation (primary measure)
    if rule_switch_errors >= THRESHOLDS['rule_switch_errors_elevated']:
        interaction_score += 60
        observations.append("Adjustment needed when sorting rules changed")
    elif rule_switch_errors >= THRESHOLDS['rule_switch_errors_normal']:
        interaction_score += 30
        observations.append("Some hesitation after rule changes")
    else:
        strengths.append("Good adaptation to changing rules")
    
    # Stress: performance under rule changes
    if rule_switch_errors > 4:
        stress_score += 40
    
    # Attention: overall accuracy
    if accuracy >= 0.90:
        strengths.append("Accurate sorting throughout")
    elif accuracy < 0.70:
        attention_score += 30
        observations.append("Some sorting errors observed")
    
    return GameReport(
        game_id='color_sort',
        game_name=GAME_NAMES['color_sort'],
        description=GAME_DESCRIPTIONS['color_sort'],
        performance={
            'accuracy': f"{accuracy * 100:.0f}%",
            'rule_switch_errors': rule_switch_errors,
            'items_sorted': total_items,
        },
        strengths=strengths,
        observations=observations,
        stress_contribution=min(100, stress_score),
        attention_contribution=min(100, attention_score),
        interaction_contribution=min(100, interaction_score),
    )


def analyze_reaction_time(features: Dict[str, Any]) -> GameReport:
    """Analyze Reaction Time game performance."""
    stress_score = 0
    attention_score = 0
    interaction_score = 0
    strengths = []
    observations = []
    
    impulse_errors = features.get('impulse_errors', 0)
    false_starts = features.get('false_starts', 0)
    missed_targets = features.get('missed_targets', 0)
    latency_mean = features.get('latency_mean', 0)
    accuracy = features.get('accuracy_rate', 1.0)
    
    # Stress: impulsivity and pressure
    total_impulsive = impulse_errors + false_starts
    if total_impulsive >= 5:
        stress_score += 60
        observations.append("Frequent early responses observed")
    elif total_impulsive >= 2:
        stress_score += 30
        observations.append("Some early responses noted")
    else:
        strengths.append("Good impulse control")
    
    # Attention: missed targets and consistency
    if missed_targets >= 4:
        attention_score += 50
        observations.append("Several targets were missed")
    elif missed_targets >= 2:
        attention_score += 25
    else:
        strengths.append("Strong sustained attention")
    
    # Speed assessment
    if latency_mean < 400 and accuracy >= 0.85:
        strengths.append("Excellent reaction speed")
    elif latency_mean > 700:
        attention_score += 20
    
    return GameReport(
        game_id='reaction_time',
        game_name=GAME_NAMES['reaction_time'],
        description=GAME_DESCRIPTIONS['reaction_time'],
        performance={
            'avg_reaction': f"{latency_mean:.0f}ms",
            'accuracy': f"{accuracy * 100:.0f}%",
            'impulse_errors': impulse_errors,
            'false_starts': false_starts,
            'missed': missed_targets,
        },
        strengths=strengths,
        observations=observations,
        stress_contribution=min(100, stress_score),
        attention_contribution=min(100, attention_score),
        interaction_contribution=min(100, interaction_score),
    )


def analyze_pattern_memory(features: Dict[str, Any]) -> GameReport:
    """Analyze Pattern Memory game performance."""
    stress_score = 0
    attention_score = 0
    interaction_score = 0
    strengths = []
    observations = []
    
    max_level = features.get('max_level_reached', 0)
    total_errors = features.get('total_errors', 0)
    accuracy = features.get('accuracy_rate', 1.0)
    
    # Attention: sequence memory
    if max_level >= 6:
        strengths.append("Excellent sequence memory")
    elif max_level >= 4:
        strengths.append("Good pattern recall")
    else:
        attention_score += 30
        observations.append("Shorter pattern sequences recalled")
    
    # Stress: error patterns
    if total_errors >= 5:
        stress_score += 40
    elif total_errors >= 3:
        stress_score += 20
    
    # Interaction: pattern approach
    if accuracy >= 0.85:
        strengths.append("Accurate pattern reproduction")
        interaction_score += 0
    elif accuracy < 0.60:
        interaction_score += 30
        observations.append("Some difficulty with exact pattern reproduction")
    
    return GameReport(
        game_id='pattern_memory',
        game_name=GAME_NAMES['pattern_memory'],
        description=GAME_DESCRIPTIONS['pattern_memory'],
        performance={
            'max_level': max_level,
            'accuracy': f"{accuracy * 100:.0f}%",
            'total_errors': total_errors,
        },
        strengths=strengths,
        observations=observations,
        stress_contribution=min(100, stress_score),
        attention_contribution=min(100, attention_score),
        interaction_contribution=min(100, interaction_score),
    )


def analyze_focus_tracker(features: Dict[str, Any]) -> GameReport:
    """Analyze Focus Tracker game performance."""
    stress_score = 0
    attention_score = 0
    interaction_score = 0
    strengths = []
    observations = []
    
    distractor_hits = features.get('distractor_hits', 0)
    tracking_lost = features.get('tracking_loss_count', 0)
    tracking_accuracy = features.get('tracking_accuracy', 0.9)
    duration = features.get('session_duration_ms', 0)
    
    # Attention: distraction resistance (primary)
    if distractor_hits >= THRESHOLDS['distractor_hits_elevated']:
        attention_score += 60
        observations.append("Distractors drew attention away from target")
    elif distractor_hits >= THRESHOLDS['distractor_hits_normal']:
        attention_score += 30
    else:
        strengths.append("Good distraction resistance")
    
    # Attention: sustained tracking
    if tracking_lost >= 5:
        attention_score += 40
        observations.append("Target tracking was interrupted several times")
    elif tracking_lost >= 2:
        attention_score += 20
    else:
        strengths.append("Strong sustained focus")
    
    # Stress: frustration indicators
    if distractor_hits > 5 or tracking_lost > 5:
        stress_score += 30
    
    return GameReport(
        game_id='focus_tracker',
        game_name=GAME_NAMES['focus_tracker'],
        description=GAME_DESCRIPTIONS['focus_tracker'],
        performance={
            'tracking_accuracy': f"{tracking_accuracy * 100:.0f}%",
            'distractor_hits': distractor_hits,
            'tracking_lost': tracking_lost,
            'duration': f"{duration / 1000:.0f}s",
        },
        strengths=strengths,
        observations=observations,
        stress_contribution=min(100, stress_score),
        attention_contribution=min(100, attention_score),
        interaction_contribution=min(100, interaction_score),
    )


# Game analyzer mapping
GAME_ANALYZERS = {
    'shape_matcher': analyze_shape_matcher,
    'memory_cards': analyze_memory_cards,
    'color_sort': analyze_color_sort,
    'reaction_time': analyze_reaction_time,
    'pattern_memory': analyze_pattern_memory,
    'focus_tracker': analyze_focus_tracker,
}


# =========================================
# COMPREHENSIVE REPORT GENERATION
# =========================================

def calculate_comprehensive_indicators(
    game_features: Dict[str, Dict[str, Any]]
) -> ComprehensiveReport:
    """
    Calculate comprehensive behavioral indicators from multiple game sessions.
    
    Args:
        game_features: Dict mapping game_id to extracted features
        
    Returns:
        ComprehensiveReport with all indicators and game reports
    """
    game_reports = []
    
    # Weighted scores per indicator
    stress_weighted = 0.0
    attention_weighted = 0.0
    interaction_weighted = 0.0
    
    # Track weights used (for normalization)
    stress_weight_sum = 0.0
    attention_weight_sum = 0.0
    interaction_weight_sum = 0.0
    
    all_strengths = []
    all_observations = []
    
    # Analyze each game
    for game_id, features in game_features.items():
        if game_id not in GAME_ANALYZERS:
            continue
            
        # Get game-specific analysis
        report = GAME_ANALYZERS[game_id](features)
        game_reports.append(report)
        
        # Get weights for this game
        weights = GAME_WEIGHTS.get(game_id, {'stress': 0.1, 'attention': 0.1, 'interaction': 0.1})
        
        # Apply weighted contributions
        stress_weighted += report.stress_contribution * weights['stress']
        attention_weighted += report.attention_contribution * weights['attention']
        interaction_weighted += report.interaction_contribution * weights['interaction']
        
        stress_weight_sum += weights['stress']
        attention_weight_sum += weights['attention']
        interaction_weight_sum += weights['interaction']
        
        # Collect strengths and observations
        all_strengths.extend(report.strengths)
        all_observations.extend(report.observations)
    
    # Normalize scores (handle case with fewer games)
    if stress_weight_sum > 0:
        stress_score = int(stress_weighted / stress_weight_sum)
    else:
        stress_score = 0
        
    if attention_weight_sum > 0:
        attention_score = int(attention_weighted / attention_weight_sum)
    else:
        attention_score = 0
        
    if interaction_weight_sum > 0:
        interaction_score = int(interaction_weighted / interaction_weight_sum)
    else:
        interaction_score = 0
    
    # Cap scores
    stress_score = min(100, max(0, stress_score))
    attention_score = min(100, max(0, attention_score))
    interaction_score = min(100, max(0, interaction_score))
    
    # Create indicator results
    stress_indicator = IndicatorResult(
        score=stress_score,
        level=get_level_from_score(stress_score),
        observations=[o for o in all_observations if 'hesitation' in o.lower() or 'error' in o.lower() or 'early' in o.lower()],
        strengths=[s for s in all_strengths if 'control' in s.lower() or 'decision' in s.lower()],
    )
    
    attention_indicator = IndicatorResult(
        score=attention_score,
        level=get_level_from_score(attention_score),
        observations=[o for o in all_observations if 'attention' in o.lower() or 'distract' in o.lower() or 'miss' in o.lower() or 'variable' in o.lower()],
        strengths=[s for s in all_strengths if 'attention' in s.lower() or 'focus' in s.lower() or 'memory' in s.lower() or 'consistent' in s.lower()],
    )
    
    interaction_indicator = IndicatorResult(
        score=interaction_score,
        level=get_level_from_score(interaction_score),
        observations=[o for o in all_observations if 'rule' in o.lower() or 'adapt' in o.lower() or 'change' in o.lower() or 'strategy' in o.lower()],
        strengths=[s for s in all_strengths if 'adapt' in s.lower() or 'strateg' in s.lower() or 'flexible' in s.lower()],
    )
    
    # Generate overall summary
    overall_summary = generate_overall_summary(
        stress_indicator, attention_indicator, interaction_indicator, len(game_reports)
    )
    
    # Deduplicate strengths and observations
    unique_strengths = list(dict.fromkeys(all_strengths))[:5]
    unique_observations = list(dict.fromkeys(all_observations))[:3]
    
    return ComprehensiveReport(
        stress_indicator=stress_indicator,
        attention_indicator=attention_indicator,
        interaction_indicator=interaction_indicator,
        game_reports=game_reports,
        overall_summary=overall_summary,
        overall_strengths=unique_strengths,
        areas_to_explore=unique_observations,
        disclaimer=ETHICAL_DISCLAIMER,
    )


def generate_overall_summary(
    stress: IndicatorResult,
    attention: IndicatorResult,
    interaction: IndicatorResult,
    games_played: int
) -> str:
    """Generate a parent-friendly overall summary."""
    
    messages = []
    
    # Stress summary
    if stress.level == IndicatorLevel.LOW:
        messages.append("Behavioral patterns suggest a relaxed approach to the games.")
    elif stress.level == IndicatorLevel.MODERATE:
        messages.append("Some patterns suggest mild performance pressure during certain tasks.")
    else:
        messages.append("Response patterns may indicate some tension during gameplay.")
    
    # Attention summary
    if attention.level == IndicatorLevel.LOW:
        messages.append("Focus and attention appeared consistent throughout.")
    elif attention.level == IndicatorLevel.MODERATE:
        messages.append("Some variability in focus was observed across different tasks.")
    else:
        messages.append("Attention patterns varied noticeably between activities.")
    
    # Interaction summary
    if interaction.level == IndicatorLevel.LOW:
        messages.append("Good flexibility when adapting to changing rules and patterns.")
    elif interaction.level == IndicatorLevel.MODERATE:
        messages.append("Some adjustment time was needed when task requirements changed.")
    else:
        messages.append("Transitions between different task types showed some challenges.")
    
    return " ".join(messages)


def format_report_for_display(report: ComprehensiveReport) -> Dict[str, Any]:
    """Format the comprehensive report for JSON/API response."""
    return {
        'disclaimer': report.disclaimer,
        'indicators': {
            'stress': {
                'score': report.stress_indicator.score,
                'level': report.stress_indicator.level.value,
                'description': 'Response patterns suggesting emotional load',
            },
            'attention': {
                'score': report.attention_indicator.score,
                'level': report.attention_indicator.level.value,
                'description': 'Focus and attention consistency patterns',
            },
            'interaction': {
                'score': report.interaction_indicator.score,
                'level': report.interaction_indicator.level.value,
                'description': 'Cognitive flexibility and adaptation patterns',
            },
        },
        'summary': report.overall_summary,
        'strengths': report.overall_strengths,
        'areas_to_explore': report.areas_to_explore,
        'game_reports': [
            {
                'game_id': gr.game_id,
                'game_name': gr.game_name,
                'description': gr.description,
                'performance': gr.performance,
                'strengths': gr.strengths,
                'observations': gr.observations,
                'indicator_contribution': {
                    'stress': gr.stress_contribution,
                    'attention': gr.attention_contribution,
                    'interaction': gr.interaction_contribution,
                }
            }
            for gr in report.game_reports
        ],
    }
