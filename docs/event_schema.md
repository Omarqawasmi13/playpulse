# PlayPulse - Event Logging Schema

## Event Structure

Every gameplay event follows this schema:

```json
{
  "ts": "2026-01-03T08:25:00.123Z",
  "child_id": "550e8400-e29b-41d4-a716-446655440000",
  "session_id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  "game_id": "shape_matcher",
  "trial_id": "trial_001",
  "event_type": "option_selected",
  "payload": {
    "selected_option": "B",
    "correct_option": "B",
    "is_correct": true,
    "response_time_ms": 1234
  }
}
```

## Field Definitions

| Field | Type | Description |
|-------|------|-------------|
| `ts` | ISO 8601 string | Event timestamp (client-side, millisecond precision) |
| `child_id` | UUID | Anonymous identifier for the child |
| `session_id` | UUID | Unique session identifier |
| `game_id` | string | Game identifier (`shape_matcher`, `memory_cards`, `color_sort`) |
| `trial_id` | string | Identifier for current trial/level within the game |
| `event_type` | string | Type of event (see below) |
| `payload` | JSONB | Event-specific data |

---

## Event Types

### Session Events
| Type | Description | Payload |
|------|-------------|---------|
| `game_start` | Session begins | `{game_version, difficulty_level}` |
| `game_end` | Session ends | `{total_trials, completed, reason}` |
| `level_complete` | Level/round finished | `{level_id, score, time_spent_ms}` |

### Trial Events
| Type | Description | Payload |
|------|-------------|---------|
| `trial_start` | New trial begins | `{trial_number, difficulty}` |
| `stimulus_shown` | Target/prompt displayed | `{stimulus_type, stimulus_id, options}` |
| `trial_end` | Trial concluded | `{outcome, final_response}` |

### Interaction Events
| Type | Description | Payload |
|------|-------------|---------|
| `option_hover` | Mouse over option | `{option_id, hover_duration_ms}` |
| `option_selected` | Option clicked | `{selected_option, is_correct, response_time_ms}` |
| `decision_changed` | Changed selection | `{from_option, to_option, change_count}` |

### Problem Indicators
| Type | Description | Payload |
|------|-------------|---------|
| `timeout` | No response in time | `{allowed_time_ms, trial_id}` |
| `task_abandoned` | Left game early | `{trials_completed, total_trials, time_in_game_ms}` |
| `pause_detected` | Inactivity detected | `{pause_duration_ms, after_event}` |

---

## Example Batch Log

A typical session produces events like this:

```json
{
  "events": [
    {
      "ts": "2026-01-03T08:25:00.000Z",
      "child_id": "550e8400-e29b-41d4-a716-446655440000",
      "session_id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
      "game_id": "shape_matcher",
      "trial_id": null,
      "event_type": "game_start",
      "payload": {"game_version": "1.0", "difficulty_level": "normal"}
    },
    {
      "ts": "2026-01-03T08:25:01.500Z",
      "child_id": "550e8400-e29b-41d4-a716-446655440000",
      "session_id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
      "game_id": "shape_matcher",
      "trial_id": "trial_001",
      "event_type": "trial_start",
      "payload": {"trial_number": 1, "difficulty": "easy"}
    },
    {
      "ts": "2026-01-03T08:25:01.550Z",
      "child_id": "550e8400-e29b-41d4-a716-446655440000",
      "session_id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
      "game_id": "shape_matcher",
      "trial_id": "trial_001",
      "event_type": "stimulus_shown",
      "payload": {"stimulus_type": "shape", "stimulus_id": "blue_triangle", "options": ["A", "B", "C", "D"]}
    },
    {
      "ts": "2026-01-03T08:25:02.800Z",
      "child_id": "550e8400-e29b-41d4-a716-446655440000",
      "session_id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
      "game_id": "shape_matcher",
      "trial_id": "trial_001",
      "event_type": "option_hover",
      "payload": {"option_id": "A", "hover_duration_ms": 200}
    },
    {
      "ts": "2026-01-03T08:25:03.100Z",
      "child_id": "550e8400-e29b-41d4-a716-446655440000",
      "session_id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
      "game_id": "shape_matcher",
      "trial_id": "trial_001",
      "event_type": "option_hover",
      "payload": {"option_id": "B", "hover_duration_ms": 150}
    },
    {
      "ts": "2026-01-03T08:25:03.500Z",
      "child_id": "550e8400-e29b-41d4-a716-446655440000",
      "session_id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
      "game_id": "shape_matcher",
      "trial_id": "trial_001",
      "event_type": "option_selected",
      "payload": {"selected_option": "B", "is_correct": true, "response_time_ms": 1950}
    },
    {
      "ts": "2026-01-03T08:25:03.550Z",
      "child_id": "550e8400-e29b-41d4-a716-446655440000",
      "session_id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
      "game_id": "shape_matcher",
      "trial_id": "trial_001",
      "event_type": "trial_end",
      "payload": {"outcome": "correct", "final_response": "B"}
    },
    {
      "ts": "2026-01-03T08:25:04.000Z",
      "child_id": "550e8400-e29b-41d4-a716-446655440000",
      "session_id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
      "game_id": "shape_matcher",
      "trial_id": "trial_002",
      "event_type": "trial_start",
      "payload": {"trial_number": 2, "difficulty": "easy"}
    },
    {
      "ts": "2026-01-03T08:25:09.100Z",
      "child_id": "550e8400-e29b-41d4-a716-446655440000",
      "session_id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
      "game_id": "shape_matcher",
      "trial_id": "trial_002",
      "event_type": "timeout",
      "payload": {"allowed_time_ms": 5000, "trial_id": "trial_002"}
    }
  ]
}
```

---

## Timestamp Guidelines

1. **Client-side timestamps**: Captured in browser using `new Date().toISOString()`
2. **Millisecond precision**: Essential for latency calculations
3. **Batch sending**: Events collected locally, sent in batches every 5-10 events or on trial end
4. **Offline handling**: Events queued locally if connection lost

---

## Privacy Notes

- `child_id` is an anonymous UUID generated client-side
- No personally identifiable information (PII) in events
- No names, photos, or location data collected
- Events contain only behavioral data
