"""
PlayPulse - Development Server Entry Point
"""

from app import create_app

app = create_app()

if __name__ == '__main__':
    print("=" * 50)
    print("PlayPulse API Server")
    print("=" * 50)
    print("Starting development server...")
    print("API available at: http://localhost:5000/api")
    print("Health check: http://localhost:5000/api/health")
    print("=" * 50)
    
    app.run(
        host='0.0.0.0',
        port=5000,
        debug=True
    )
