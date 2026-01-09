"""
PlayPulse - Flask Application Factory
"""

import os
from flask import Flask, send_from_directory
from flask_cors import CORS
from .config import get_config


def create_app(config_class=None):
    """
    Application factory for creating Flask app instance.
    
    Args:
        config_class: Configuration class to use (optional)
    
    Returns:
        Flask application instance
    """
    # Get the frontend directory path
    backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    frontend_dir = os.path.join(os.path.dirname(backend_dir), 'frontend')
    
    app = Flask(__name__, static_folder=frontend_dir, static_url_path='')
    
    # Load configuration
    if config_class is None:
        config_class = get_config()
    
    app.config.from_object(config_class)
    
    # Validate configuration
    try:
        config_class.validate()
    except ValueError as e:
        app.logger.warning(f"Configuration warning: {e}")
    
    # Secret key for sessions
    app.secret_key = app.config.get('SECRET_KEY', 'playpulse-dev-secret-key-change-in-prod')
    
    # Initialize CORS with credentials support
    CORS(app, origins=app.config.get('CORS_ORIGINS', ['*']), supports_credentials=True)
    
    # Register blueprints
    from .routes import sessions_bp, events_bp, reports_bp, auth_bp
    
    app.register_blueprint(sessions_bp, url_prefix='/api')
    app.register_blueprint(events_bp, url_prefix='/api')
    app.register_blueprint(reports_bp, url_prefix='/api')
    app.register_blueprint(auth_bp, url_prefix='/api')
    
    # Root route - serve index.html
    @app.route('/')
    def index():
        return send_from_directory(frontend_dir, 'index.html')
    
    # Serve game.html (Shape Matcher)
    @app.route('/game')
    @app.route('/game.html')
    def game():
        return send_from_directory(frontend_dir, 'game.html')
    
    # Serve memory.html (Memory Cards)
    @app.route('/memory')
    @app.route('/memory.html')
    def memory():
        return send_from_directory(frontend_dir, 'memory.html')
    
    # Serve colorsort.html (Color Sort)
    @app.route('/colorsort')
    @app.route('/colorsort.html')
    def colorsort():
        return send_from_directory(frontend_dir, 'colorsort.html')
    
    # Auth pages
    @app.route('/login')
    @app.route('/login.html')
    def login_page():
        return send_from_directory(frontend_dir, 'login.html')
    
    @app.route('/signup')
    @app.route('/signup.html')
    def signup_page():
        return send_from_directory(frontend_dir, 'signup.html')
    
    @app.route('/dashboard')
    @app.route('/dashboard.html')
    def dashboard_page():
        return send_from_directory(frontend_dir, 'dashboard.html')
    
    # Serve play.html (Child Dashboard)
    @app.route('/play')
    @app.route('/play.html')
    def play_page():
        return send_from_directory(frontend_dir, 'play.html')
    
    # Serve select-child.html
    @app.route('/select-child')
    @app.route('/select-child.html')
    def select_child_page():
        return send_from_directory(frontend_dir, 'select-child.html')
    
    # Serve settings.html
    @app.route('/settings')
    @app.route('/settings.html')
    def settings_page():
        return send_from_directory(frontend_dir, 'settings.html')
    
    # Serve reaction.html
    @app.route('/reaction')
    @app.route('/reaction.html')
    def reaction_page():
        return send_from_directory(frontend_dir, 'reaction.html')
    
    # Serve pattern.html
    @app.route('/pattern')
    @app.route('/pattern.html')
    def pattern_page():
        return send_from_directory(frontend_dir, 'pattern.html')
    
    # Serve focus.html
    @app.route('/focus')
    @app.route('/focus.html')
    def focus_page():
        return send_from_directory(frontend_dir, 'focus.html')
    
    # Serve adventure.html
    @app.route('/adventure')
    @app.route('/adventure.html')
    def adventure_page():
        return send_from_directory(frontend_dir, 'adventure.html')
    
    # Serve report.html
    @app.route('/report')
    @app.route('/report.html')
    def report():
        return send_from_directory(frontend_dir, 'report.html')
    
    # Serve JS files
    @app.route('/js/<path:filename>')
    def serve_js(filename):
        return send_from_directory(os.path.join(frontend_dir, 'js'), filename)
    
    # Health check endpoint
    @app.route('/api/health')
    def health_check():
        return {
            'status': 'healthy',
            'service': 'PlayPulse API',
            'version': '1.0.0'
        }
    
    return app
