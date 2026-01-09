# PlayPulse MVP

**Behavioral Stress Detection Through Play**

PlayPulse detects early hidden psychological stress in children by analyzing in-game behavior (Micro Decision Patterns) — without direct questions and without external devices.

> ⚠️ **Important**: This system provides behavioral observations only. It is **NOT** a medical or psychological diagnosis. For concerns about your child's wellbeing, please consult a qualified healthcare professional.

---

## 🚀 Quick Start

### Prerequisites

- Python 3.9+
- Node.js (optional, for live server)
- Supabase account (free tier works)

### 1. Setup Supabase

1. Create a project at [supabase.com](https://supabase.com)
2. Go to **SQL Editor** and run the contents of `database/schema.sql`
3. Go to **Settings → API** and copy:
   - Project URL
   - `service_role` key (secret!)

### 2. Setup Backend

```bash
cd backend

# Create virtual environment
python -m venv venv

# Activate (Windows)
venv\Scripts\activate

# Activate (Mac/Linux)
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Create .env file
copy .env.example .env   # Windows
# cp .env.example .env   # Mac/Linux

# Edit .env with your Supabase credentials
```

Edit `.env`:
```
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-here
```

### 3. Run Backend

```bash
python run.py
```

API will be available at: `http://localhost:5000/api`

### 4. Run Frontend

Option A: Open directly in browser
```
Open frontend/index.html in your browser
```

Option B: Use a local server (recommended for CORS)
```bash
cd frontend
npx serve .
# or
python -m http.server 8080
```

---

## 📁 Project Structure

```
playpulse/
├── README.md
├── docs/
│   ├── games_design.md      # Cognitive games design document
│   └── event_schema.md      # Event logging schema
├── database/
│   ├── schema.sql           # Supabase DDL
│   └── security_notes.md    # RLS implementation guide
├── backend/
│   ├── requirements.txt
│   ├── run.py               # Entry point
│   ├── .env.example
│   └── app/
│       ├── __init__.py      # Flask app factory
│       ├── config.py        # Configuration
│       ├── routes/          # API endpoints
│       ├── repositories/    # Data access layer
│       └── scoring/         # Feature extraction & scoring
└── frontend/
    ├── index.html           # Landing page
    ├── game.html            # Shape Matcher game
    ├── report.html          # Parent report
    └── js/
        ├── app.js           # API helpers
        ├── game.js          # Game logic
        └── report.js        # Report display
```

---

## 🎮 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/sessions/start` | Start a new game session |
| POST | `/api/events` | Log gameplay events (batch) |
| POST | `/api/sessions/close` | End session and trigger analysis |
| GET | `/api/reports/session/<id>` | Get report for a session |
| GET | `/api/reports/child/<id>` | Get all reports for a child |
| GET | `/api/health` | Health check |

### Example: Start Session

```bash
curl -X POST http://localhost:5000/api/sessions/start \
  -H "Content-Type: application/json" \
  -d '{"game_id": "shape_matcher"}'
```

Response:
```json
{
  "success": true,
  "session_id": "uuid",
  "child_id": "uuid",
  "game_id": "shape_matcher"
}
```

---

## 📊 Behavioral Features

20+ features are extracted from gameplay events:

- **Latency metrics**: mean, median, std, min, max
- **Decision patterns**: switch rate, hover count
- **Engagement**: timeout rate, abandonment
- **Trends**: latency trend, accuracy trend
- **Performance**: accuracy rate, correct/incorrect counts

---

## 🔒 Security

- Anonymous UUIDs only (no PII)
- All database access through backend API
- Service role key never exposed to frontend
- CORS enabled for local development

---

## 📝 License

For educational and research purposes only.
