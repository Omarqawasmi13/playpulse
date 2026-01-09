"""
PlayPulse - Authentication Routes
"""

import hashlib
import secrets
from flask import Blueprint, request, jsonify, session
from ..repositories import SupabaseRepository


auth_bp = Blueprint('auth', __name__)


def hash_password(password: str) -> str:
    """Hash password with SHA-256 and salt."""
    salt = secrets.token_hex(16)
    hashed = hashlib.sha256((password + salt).encode()).hexdigest()
    return f"{salt}:{hashed}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify password against stored hash."""
    try:
        salt, hashed = stored_hash.split(':')
        check_hash = hashlib.sha256((password + salt).encode()).hexdigest()
        return check_hash == hashed
    except:
        return False


@auth_bp.route('/auth/signup', methods=['POST'])
def signup():
    """
    Create a new user account.
    
    Request Body:
    {
        "email": "parent@example.com",
        "password": "securePassword123",
        "name": "Parent Name"
    }
    """
    try:
        data = request.get_json() or {}
        
        email = data.get('email', '').strip().lower()
        password = data.get('password', '')
        name = data.get('name', '').strip()
        
        # Validation
        if not email or '@' not in email:
            return jsonify({'success': False, 'error': 'Valid email is required'}), 400
        
        if len(password) < 6:
            return jsonify({'success': False, 'error': 'Password must be at least 6 characters'}), 400
        
        # Check if user exists
        existing = SupabaseRepository.get_user_by_email(email)
        if existing:
            return jsonify({'success': False, 'error': 'Email already registered'}), 400
        
        # Create user
        password_hash = hash_password(password)
        user = SupabaseRepository.create_user(email, password_hash, name)
        
        if not user:
            return jsonify({'success': False, 'error': 'Failed to create account'}), 500
        
        # Set session
        session['user_id'] = user['id']
        session['email'] = user['email']
        
        return jsonify({
            'success': True,
            'user': {
                'id': user['id'],
                'email': user['email'],
                'name': user.get('name')
            }
        })
    
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@auth_bp.route('/auth/login', methods=['POST'])
def login():
    """
    Login with email and password.
    
    Request Body:
    {
        "email": "parent@example.com",
        "password": "securePassword123"
    }
    """
    try:
        data = request.get_json() or {}
        
        email = data.get('email', '').strip().lower()
        password = data.get('password', '')
        
        if not email or not password:
            return jsonify({'success': False, 'error': 'Email and password required'}), 400
        
        # Find user
        user = SupabaseRepository.get_user_by_email(email)
        
        if not user:
            return jsonify({'success': False, 'error': 'Invalid email or password'}), 401
        
        # Verify password
        if not verify_password(password, user['password_hash']):
            return jsonify({'success': False, 'error': 'Invalid email or password'}), 401
        
        # Update last login
        SupabaseRepository.update_user_last_login(user['id'])
        
        # Set session
        session['user_id'] = user['id']
        session['email'] = user['email']
        
        return jsonify({
            'success': True,
            'user': {
                'id': user['id'],
                'email': user['email'],
                'name': user.get('name')
            }
        })
    
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@auth_bp.route('/auth/logout', methods=['POST'])
def logout():
    """Logout current user."""
    session.clear()
    return jsonify({'success': True})


@auth_bp.route('/auth/me', methods=['GET'])
def get_current_user():
    """Get current logged in user."""
    user_id = session.get('user_id')
    
    if not user_id:
        return jsonify({'success': False, 'authenticated': False}), 401
    
    user = SupabaseRepository.get_user_by_id(user_id)
    
    if not user:
        session.clear()
        return jsonify({'success': False, 'authenticated': False}), 401
    
    return jsonify({
        'success': True,
        'authenticated': True,
        'user': {
            'id': user['id'],
            'email': user['email'],
            'name': user.get('name')
        }
    })


@auth_bp.route('/auth/children', methods=['GET'])
def get_user_children():
    """Get all children for the logged in user."""
    user_id = session.get('user_id')
    
    if not user_id:
        return jsonify({'success': False, 'error': 'Not authenticated'}), 401
    
    children = SupabaseRepository.get_user_children(user_id)
    
    return jsonify({
        'success': True,
        'children': children
    })


@auth_bp.route('/auth/children', methods=['POST'])
def add_child():
    """Add a new child profile."""
    user_id = session.get('user_id')
    
    if not user_id:
        return jsonify({'success': False, 'error': 'Not authenticated'}), 401
    
    data = request.get_json() or {}
    name = data.get('name', '').strip()
    
    if not name:
        return jsonify({'success': False, 'error': 'Child name is required'}), 400
    
    child = SupabaseRepository.create_child_for_user(user_id, name)
    
    if not child:
        return jsonify({'success': False, 'error': 'Failed to create child profile'}), 500
    
    return jsonify({
        'success': True,
        'child': child
    })


@auth_bp.route('/auth/update-email', methods=['POST'])
def update_email():
    """Update user's email address."""
    user_id = session.get('user_id')
    
    if not user_id:
        return jsonify({'success': False, 'error': 'Not authenticated'}), 401
    
    data = request.get_json() or {}
    new_email = data.get('email', '').strip().lower()
    
    if not new_email or '@' not in new_email:
        return jsonify({'success': False, 'error': 'Valid email is required'}), 400
    
    # Check if email already used
    existing = SupabaseRepository.get_user_by_email(new_email)
    if existing and existing['id'] != user_id:
        return jsonify({'success': False, 'error': 'Email already in use'}), 400
    
    try:
        client = SupabaseRepository.get_client()
        client.table('users').update({'email': new_email}).eq('id', user_id).execute()
        session['email'] = new_email
        return jsonify({'success': True})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@auth_bp.route('/auth/update-password', methods=['POST'])
def update_password():
    """Update user's password."""
    user_id = session.get('user_id')
    
    if not user_id:
        return jsonify({'success': False, 'error': 'Not authenticated'}), 401
    
    data = request.get_json() or {}
    current_password = data.get('current_password', '')
    new_password = data.get('new_password', '')
    
    if not current_password or not new_password:
        return jsonify({'success': False, 'error': 'Both passwords required'}), 400
    
    if len(new_password) < 6:
        return jsonify({'success': False, 'error': 'Password must be at least 6 characters'}), 400
    
    # Verify current password
    user = SupabaseRepository.get_user_by_id(user_id)
    if not user:
        return jsonify({'success': False, 'error': 'User not found'}), 404
    
    if not verify_password(current_password, user['password_hash']):
        return jsonify({'success': False, 'error': 'Current password is incorrect'}), 401
    
    # Update password
    try:
        new_hash = hash_password(new_password)
        client = SupabaseRepository.get_client()
        client.table('users').update({'password_hash': new_hash}).eq('id', user_id).execute()
        return jsonify({'success': True})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500
