/**
 * PlayPulse - API Helper Functions
 * Handles communication with the Flask backend
 */

// API Configuration
// API Configuration
// Uses PLAYPULSE_CONFIG if available (from config.js), otherwise falls back to localhost
const API_BASE_URL = (typeof PLAYPULSE_CONFIG !== 'undefined')
    ? PLAYPULSE_CONFIG.API_BASE_URL
    : 'http://localhost:5000/api';

// Storage keys
const STORAGE_KEYS = {
    CHILD_ID: 'playpulse_child_id',
    SESSION_ID: 'playpulse_session_id',
    GAME_ID: 'playpulse_game_id'
};

/**
 * Generate a UUID v4
 * @returns {string} UUID string
 */
function generateUUID() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
        const r = Math.random() * 16 | 0;
        const v = c === 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}

/**
 * Get or create a child ID
 * @returns {string} Anonymous child UUID
 */
function getChildId() {
    let childId = localStorage.getItem(STORAGE_KEYS.CHILD_ID);
    if (!childId) {
        childId = generateUUID();
        localStorage.setItem(STORAGE_KEYS.CHILD_ID, childId);
    }
    return childId;
}

/**
 * Get current session ID
 * @returns {string|null} Session UUID or null
 */
function getSessionId() {
    return sessionStorage.getItem(STORAGE_KEYS.SESSION_ID);
}

/**
 * Set session ID
 * @param {string} sessionId - Session UUID
 */
function setSessionId(sessionId) {
    sessionStorage.setItem(STORAGE_KEYS.SESSION_ID, sessionId);
}

/**
 * Get current game ID
 * @returns {string|null} Game ID or null
 */
function getGameId() {
    return sessionStorage.getItem(STORAGE_KEYS.GAME_ID);
}

/**
 * Set game ID
 * @param {string} gameId - Game identifier
 */
function setGameId(gameId) {
    sessionStorage.setItem(STORAGE_KEYS.GAME_ID, gameId);
}

/**
 * Clear session data
 */
function clearSession() {
    sessionStorage.removeItem(STORAGE_KEYS.SESSION_ID);
    sessionStorage.removeItem(STORAGE_KEYS.GAME_ID);
}

// =========================================
// API Functions
// =========================================

/**
 * Start a new game session
 * @param {string} gameId - Game identifier (shape_matcher, memory_cards, color_sort)
 * @param {Object} metadata - Optional metadata
 * @returns {Promise<Object>} Session data
 */
async function startSession(gameId, metadata = {}) {
    const childId = getChildId();

    const response = await fetch(`${API_BASE_URL}/sessions/start`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            game_id: gameId,
            child_id: childId,
            metadata: metadata
        })
    });

    const data = await response.json();

    if (data.success) {
        setSessionId(data.session_id);
        setGameId(gameId);
    }

    return data;
}

/**
 * Create a session (alias for new games that pass childId explicitly)
 * @param {string} childId - Child UUID  
 * @param {string} gameId - Game identifier
 * @param {Object} metadata - Optional metadata
 * @returns {Promise<Object>} Session data
 */
async function createSession(childId, gameId, metadata = {}) {
    const response = await fetch(`${API_BASE_URL}/sessions/start`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            game_id: gameId,
            child_id: childId,
            metadata: metadata
        })
    });

    const data = await response.json();

    if (data.success) {
        setSessionId(data.session_id);
        setGameId(gameId);
    }

    return data;
}

/**
 * Set session (convenience function)
 * @param {string} sessionId - Session UUID
 */
function setSession(sessionId) {
    setSessionId(sessionId);
}

/**
 * Log a batch of events
 * @param {Array} events - Array of event objects
 * @returns {Promise<Object>} Response data
 */
async function logEvents(events) {
    const response = await fetch(`${API_BASE_URL}/events`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ events })
    });

    return response.json();
}

/**
 * Log a single event
 * @param {string} eventType - Event type
 * @param {Object} payload - Event payload
 * @param {string} trialId - Optional trial ID
 * @returns {Promise<Object>} Response data
 */
async function logEvent(eventType, payload = {}, trialId = null) {
    const event = {
        ts: new Date().toISOString(),
        child_id: getChildId(),
        session_id: getSessionId(),
        game_id: getGameId(),
        trial_id: trialId,
        event_type: eventType,
        payload: payload
    };

    return logEvents([event]);
}

/**
 * Close session and trigger analysis
 * @returns {Promise<Object>} Analysis data
 */
async function closeSession() {
    const sessionId = getSessionId();

    if (!sessionId) {
        throw new Error('No active session');
    }

    const response = await fetch(`${API_BASE_URL}/sessions/close`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            session_id: sessionId
        })
    });

    return response.json();
}

/**
 * Get report for a session
 * @param {string} sessionId - Session UUID
 * @returns {Promise<Object>} Report data
 */
async function getSessionReport(sessionId) {
    const response = await fetch(`${API_BASE_URL}/reports/session/${sessionId}`);
    return response.json();
}

/**
 * Get all reports for a child
 * @param {string} childId - Child UUID
 * @param {Object} options - Query options (from, to, limit)
 * @returns {Promise<Object>} Reports data
 */
async function getChildReports(childId, options = {}) {
    const params = new URLSearchParams();
    if (options.from) params.append('from', options.from);
    if (options.to) params.append('to', options.to);
    if (options.limit) params.append('limit', options.limit);

    const url = `${API_BASE_URL}/reports/child/${childId}?${params.toString()}`;
    const response = await fetch(url);
    return response.json();
}

/**
 * Get comprehensive behavioral report for a child
 * @param {string} childId - Child UUID
 * @returns {Promise<Object>} Comprehensive report data
 */
async function getComprehensiveReport(childId) {
    const response = await fetch(`${API_BASE_URL}/reports/comprehensive/${childId}`);
    return response.json();
}

/**
 * Check API health
 * @returns {Promise<Object>} Health status
 */
async function checkHealth() {
    try {
        const response = await fetch(`${API_BASE_URL}/health`);
        return response.json();
    } catch (error) {
        return { status: 'error', error: error.message };
    }
}

// =========================================
// Event Queue (for batching)
// =========================================

class EventQueue {
    constructor(batchSize = 5, flushInterval = 3000) {
        this.queue = [];
        this.batchSize = batchSize;
        this.flushInterval = flushInterval;
        this.timer = null;
    }

    /**
     * Add event to queue
     * @param {string} eventType - Event type
     * @param {Object} payload - Event payload
     * @param {string} trialId - Optional trial ID
     */
    add(eventType, payload = {}, trialId = null) {
        const event = {
            ts: new Date().toISOString(),
            child_id: getChildId(),
            session_id: getSessionId(),
            game_id: getGameId(),
            trial_id: trialId,
            event_type: eventType,
            payload: payload
        };

        this.queue.push(event);

        // Flush if batch size reached
        if (this.queue.length >= this.batchSize) {
            this.flush();
        } else if (!this.timer) {
            // Start timer for auto-flush
            this.timer = setTimeout(() => this.flush(), this.flushInterval);
        }
    }

    /**
     * Flush queue to server
     */
    async flush() {
        if (this.timer) {
            clearTimeout(this.timer);
            this.timer = null;
        }

        if (this.queue.length === 0) return;

        const events = [...this.queue];
        this.queue = [];

        try {
            await logEvents(events);
            console.log(`Flushed ${events.length} events`);
        } catch (error) {
            console.error('Failed to flush events:', error);
            // Put events back in queue
            this.queue = [...events, ...this.queue];
        }
    }

    /**
     * Get queue length
     * @returns {number} Number of pending events
     */
    get length() {
        return this.queue.length;
    }
}

// Global event queue instance
const eventQueue = new EventQueue();

// Export for use in other scripts
window.PlayPulseAPI = {
    generateUUID,
    getChildId,
    getSessionId,
    setSessionId,
    setSession,
    getGameId,
    setGameId,
    clearSession,
    startSession,
    createSession,
    logEvents,
    logEvent,
    closeSession,
    getSessionReport,
    getChildReports,
    getComprehensiveReport,
    checkHealth,
    EventQueue,
    eventQueue,
    STORAGE_KEYS,
    API_BASE_URL
};
