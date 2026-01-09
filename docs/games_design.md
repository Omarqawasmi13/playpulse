# PlayPulse - Cognitive Games Design

## Overview
Three cognitive games designed for children aged 7-12 to detect behavioral stress indicators through micro-decision patterns. No direct emotional questions are asked.

---

## Game 1: Shape Matcher

### Cognitive Goal
Measure visual processing speed, attention, and decision-making under mild time pressure.

### Gameplay Flow
1. A target shape appears at the top of the screen (e.g., blue triangle)
2. Four option shapes appear below
3. Child must click the matching shape within 5 seconds
4. 15-20 trials per session
5. Difficulty increases slightly (more similar distractors)

### Micro Decisions Generated
| Event Type | Description |
|------------|-------------|
| `stimulus_shown` | Target shape displayed with timestamp |
| `option_hover` | Mouse hovers over an option (tracks hesitation) |
| `option_selected` | Final choice made |
| `decision_changed` | Child clicks different option before confirming |
| `timeout` | No response within time limit |

### Behavioral Indicators of Stress
- **High response latency**: Delayed first response (>2s avg)
- **Decision switching**: Changing answer multiple times before confirming
- **Increasing timeouts**: More timeouts in later trials
- **Erratic timing**: High variability in response times (std > mean * 0.6)
- **Performance regression**: Accuracy drops in later trials despite easier items

---

## Game 2: Memory Cards

### Cognitive Goal
Assess working memory capacity and sustained attention over time.

### Gameplay Flow
1. Grid of face-down cards (4x4 = 8 pairs)
2. Child flips two cards per turn
3. If they match, cards stay visible
4. Goal: Find all pairs in minimum moves
5. Session includes 2-3 rounds with different themes

### Micro Decisions Generated
| Event Type | Description |
|------------|-------------|
| `card_flip` | Card revealed (first or second in pair) |
| `match_found` | Successful pair match |
| `match_failed` | Cards don't match |
| `pause_detected` | No activity for >8 seconds |
| `task_abandoned` | Game closed before completion |

### Behavioral Indicators of Stress
- **Rapid random clicking**: Very short intervals between flips (panic behavior)
- **Long pauses**: Extended inactivity suggesting avoidance or freeze response
- **Task abandonment**: Leaving game incomplete
- **Declining efficiency**: Repeated same mistakes (not learning from errors)
- **Erratic patterns**: Alternating between very fast and very slow responses

---

## Game 3: Color Sort

### Cognitive Goal
Measure cognitive flexibility and ability to adapt to rule changes.

### Gameplay Flow
1. Objects appear (e.g., colored fruits)
2. Rule displayed: "Sort by COLOR" or "Sort by SHAPE"
3. Drag object to correct bin
4. Rule changes every 5-6 items (signaled clearly)
5. 20 items total per session

### Micro Decisions Generated
| Event Type | Description |
|------------|-------------|
| `rule_shown` | New sorting rule displayed |
| `item_shown` | Object appears for sorting |
| `drag_start` | Child begins dragging object |
| `drag_cancel` | Drag abandoned mid-way |
| `item_sorted` | Object placed in bin (correct/incorrect) |
| `rule_switch_error` | Wrong sort immediately after rule change |

### Behavioral Indicators of Stress
- **Rule-switch delay**: Much longer response after rule changes
- **Perseverative errors**: Continuing old rule despite clear signal
- **Drag cancellations**: Starting to move item then stopping repeatedly
- **Accuracy decline**: More errors as session progresses
- **Avoidance behavior**: Delays or timeouts specifically on rule-switch trials

---

## Design Principles

1. **Child-Friendly**: Colorful, encouraging, no failure messaging
2. **No Direct Questions**: Stress is inferred from behavior only
3. **Appropriate Difficulty**: Challenging enough to reveal patterns, not frustrating
4. **Consistent Timing**: All events timestamped for latency analysis
5. **Positive Feedback**: All games give encouraging messages regardless of performance

---

## MVP Implementation Note

For the MVP, we implement **Shape Matcher** as the primary game. The event schema and scoring system are designed to work with all three games.
