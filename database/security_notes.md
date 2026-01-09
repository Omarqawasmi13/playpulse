# PlayPulse - Security Notes

## MVP Security Model

For the MVP, we use a **backend-only database access** pattern:

```
[Browser] → [Flask API] → [Supabase]
            (service_role key)
```

### Key Principles

1. **Never expose `service_role` key to frontend**
   - This key bypasses all Row Level Security (RLS)
   - Store only in backend `.env` file
   - Never commit to version control

2. **All database access goes through Flask API**
   - Frontend calls Flask endpoints
   - Flask uses service_role to access Supabase
   - This provides a security boundary

3. **CORS Configuration**
   - Flask configured to accept requests from frontend origin
   - In production, restrict to specific domains

---

## Future: Supabase Auth + RLS

For production, implement proper authentication:

### 1. Enable Supabase Auth
```javascript
// Frontend: Sign in anonymously or with email
const { data, error } = await supabase.auth.signInAnonymously();
```

### 2. Add RLS Policies

```sql
-- Enable RLS on all tables
ALTER TABLE children ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE analyses ENABLE ROW LEVEL SECURITY;
ALTER TABLE parent_reports ENABLE ROW LEVEL SECURITY;

-- Policy: Users can only see their own data
CREATE POLICY "Users can view own children"
ON children FOR SELECT
USING (auth.uid() = id);

CREATE POLICY "Users can insert own children"
ON children FOR INSERT
WITH CHECK (auth.uid() = id);

-- Policy: Sessions belong to children
CREATE POLICY "Users can view own sessions"
ON sessions FOR SELECT
USING (child_id = auth.uid());

CREATE POLICY "Users can insert own sessions"
ON sessions FOR INSERT
WITH CHECK (child_id = auth.uid());

-- Similar policies for events, analyses, reports...
```

### 3. Use `anon` Key in Frontend
```javascript
// Frontend now uses anon key (safe to expose)
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
```

---

## Data Privacy Considerations

1. **Anonymous UUIDs Only**
   - No names, emails, or identifiable information
   - `child_id` is randomly generated

2. **No Cross-Child Data Access**
   - Each session is isolated
   - No way to correlate children

3. **Data Retention**
   - Consider auto-deletion after X days
   - Provide data export/deletion on request

4. **GDPR/COPPA Compliance**
   - Requires legal review for production
   - Parental consent mechanisms needed
   - Data processing agreements with Supabase

---

## Environment Variables

```bash
# .env (NEVER commit this file)
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-here

# For production, also consider:
# SUPABASE_ANON_KEY=your-anon-key (for RLS-enabled access)
# FLASK_SECRET_KEY=random-secret-for-sessions
```

Add to `.gitignore`:
```
.env
.env.local
*.env
```
