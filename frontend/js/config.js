/**
 * PlayPulse Configuration
 * 
 * Change this URL when deploying to production.
 * Local: 'http://localhost:5000/api'
 * Production Example: 'https://api.playpulse.com/api'
 */

const PLAYPULSE_CONFIG = {
    // API_BASE_URL: 'http://localhost:5000/api', // Local Development

    // Auto-detects if running on localhost, otherwise assumes production relative path or specific URL
    // You can hardcode your production URL here if needed.
    API_BASE_URL: window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
        ? 'http://localhost:5000/api'
        : 'https://your-production-backend.com/api' // <--- CHANGE THIS FOR PRODUCTION
};

// Prevent modification if desired
Object.freeze(PLAYPULSE_CONFIG);
