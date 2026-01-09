"""
PlayPulse - AI Analyzer Module
Uses Google Gemini API to generate psychological insights from game performance data.
"""

import os
import google.generativeai as genai
from typing import Dict, Any, Optional

# Configure API
def configure_ai():
    api_key = os.getenv('GEMINI_API_KEY')
    if not api_key:
        print("Warning: GEMINI_API_KEY not found in environment variables")
        return False
    
    genai.configure(api_key=api_key)
    return True

def generate_ai_report(features: Dict[str, Any], game_type: str, child_age: int = 10) -> Optional[str]:
    """
    Generate a behavioral report using Gemini Pro.
    """
    if not configure_ai():
        return None

    try:
        # Use gemini-1.5-flash for speed and availability
        model = genai.GenerativeModel('gemini-1.5-flash')
        
        # Construct Prompt
        prompt = _construct_prompt(features, game_type, child_age)
        
        # Generate
        response = model.generate_content(prompt)
        return response.text
        
    except Exception as e:
        print(f"AI Generation Error: {e}")
        return None

def _construct_prompt(features: Dict[str, Any], game_type: str, age: int) -> str:
    """Helper to build the analysis prompt with game-specific context."""
    
    # Generic metrics
    metrics_text = f"""
    - Accuracy: {features.get('accuracy_rate', 0)*100:.1f}%
    - Average Response Time: {features.get('latency_mean', 0):.0f}ms
    - Consistency (Variability): {features.get('latency_cv', 0):.2f} (lower is better)
    - Distractions/Timeouts: {features.get('timeout_count', 0)}
    - Impulsive Errors: {features.get('incorrect_responses', 0)}
    - Total Trials: {features.get('total_trials', 0)}
    - Session Duration: {features.get('session_duration_ms', 0)/1000:.1f}s
    """

    # Game-specific context
    game_clean = game_type.lower().replace(' ', '_')
    
    game_contexts = {
        'shape_matcher': {
            'skill': 'Visual Perception & Processing Speed',
            'focus': 'Analyze how quickly and accurately the child identifies and matches shapes. Look for signs of hesitation vs. confident recognition.'
        },
        'memory_cards': {
            'skill': 'Short-Term Memory & Spatial Recall',
            'focus': 'Analyze memory retention. Did they make random guesses initially? Did they remember card positions effectively as the game progressed?'
        },
        'color_sort': {
            'skill': 'Cognitive Flexibility & Categorization',
            'focus': 'Analyze their ability to follow sorting rules. Did they struggle when rules changed (if applicable) or with specific colors? Check for impulsive sorting errors.'
        },
        'reaction_time': {
            'skill': 'Impulse Control & Reaction Speed',
            'focus': 'Analyze their ability to wait for the green signal (impulse control) and their raw reaction speed. High impulsive errors mean they are anticipating rather than reacting.'
        },
        'pattern_memory': {
            'skill': 'Working Memory & Sequencing',
            'focus': 'Analyze their ability to hold a sequence in memory. Did they fail on longer sequences? This tests working memory capacity.'
        },
        'focus_tracker': {
            'skill': 'Sustained Attention & Distractor Resistance',
            'focus': 'Analyze their ability to track the target over time. Did they lose track when distractors appeared? This measures sustained attention span.'
        }
    }

    # Default context if game not found
    context = game_contexts.get(game_clean, {
        'skill': 'General Cognitive Performance',
        'focus': 'Analyze general focus, speed, and accuracy.'
    })

    # Add game-specific metrics to data
    specific_metrics = ""
    
    if game_clean == 'reaction_time':
        specific_metrics = f"""
    - Impulse Errors (Tapped Red): {features.get('impulse_errors', 0)}
    - False Starts (Too Early): {features.get('false_starts', 0)}
    - Missed Targets (Too Slow): {features.get('missed_targets', 0)}
    - Correct Ignores: {features.get('correct_ignores', 0)}
        """
    elif game_clean == 'memory_cards':
        specific_metrics = f"""
    - Pairs Found: {features.get('total_pairs_found', 0)}
    - Total Moves: {features.get('total_moves', 0)}
    - Efficiency (Pairs/Moves): {features.get('memory_efficiency', 0):.2f} (1.0 is perfect)
        """
    elif game_clean == 'focus_tracker':
        specific_metrics = f"""
    - Distractor Hits: {features.get('distractor_hits', 0)}
    - Tracking Lost Count: {features.get('tracking_loss_count', 0)}
        """

    prompt = f"""
    Act as a professional child psychologist and cognitive data scientist. 
    Analyze the gameplay performance of a {age}-year-old child in the game '{game_type}'.
    
    **Target Skill:** {context['skill']}
    **Analysis Focus:** {context['focus']}
    
    **Performance Data:**
    {metrics_text}
    {specific_metrics}
    
    Task: Write a detailed, **scientific** behavioral report for the PARENTS in **ENGLISH**.
    
    **Formatting Rules:**
    1. **BOLD** all numbers, percentages, and statistical values (e.g., **350ms**, **85%**).
    2. Use clear, professional, yet accessible language.
    3. Keep it structured with the EXACT headers below.
    
    **Structure:**
    
    **🤖 Performance Analysis**
    - Provide a scientific analysis of the target skill ({context['skill']}).
    - Discuss the speed-accuracy trade-off observed.
    - Reference specific metrics (e.g., "The deviation of **{features.get('latency_cv', 0):.2f}** indicates...").
    
    **🌟 Key Strengths**
    - Identify 2-3 distinct cognitive strengths demonstrated in this session.
    
    **💡 Areas for Growth**
    - Pinpoint 1-2 cognitive areas requiring development.
    - Be constructive but precise.
    
    **🚀 Actionable Recommendation**
    - Prescribe ONE specific, non-digital activity to enhance {context['skill']}.
    
    **Tone:** Clinical, objective, yet supportive.
    **Output Language:** STRICTLY ENGLISH.
    **Length:** ~250 words.
    """
    return prompt
