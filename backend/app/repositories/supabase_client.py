"""
PlayPulse - Supabase Data Access Layer

Repository pattern for database operations using Supabase.
Using supabase-py for better developer experience and type safety.
"""

import os
from typing import Dict, List, Any, Optional
from datetime import datetime
from supabase import create_client, Client
from ..config import get_config


class SupabaseRepository:
    """
    Data access layer for Supabase operations.
    
    Uses supabase-py official SDK for:
    - Better error handling
    - Built-in retry logic
    - Type hints support
    - Simpler API than raw REST
    """
    
    _client: Optional[Client] = None
    
    @classmethod
    def get_client(cls) -> Client:
        """Get or create Supabase client singleton."""
        if cls._client is None:
            config = get_config()
            url = config.SUPABASE_URL
            key = config.SUPABASE_SERVICE_ROLE_KEY
            
            if not url or not key:
                raise ValueError("Supabase URL and service role key are required")
            
            cls._client = create_client(url, key)
        
        return cls._client
    
    # =========================================
    # CHILDREN
    # =========================================
    
    @classmethod
    def create_child(cls, child_id: Optional[str] = None) -> Dict[str, Any]:
        """
        Create a new anonymous child record.
        
        Args:
            child_id: Optional pre-generated UUID
        
        Returns:
            Created child record
        """
        client = cls.get_client()
        
        data = {}
        if child_id:
            data['id'] = child_id
        
        result = client.table('children').insert(data).execute()
        return result.data[0] if result.data else None
    
    @classmethod
    def get_child(cls, child_id: str) -> Optional[Dict[str, Any]]:
        """Get child by ID."""
        client = cls.get_client()
        result = client.table('children').select('*').eq('id', child_id).execute()
        return result.data[0] if result.data else None
    
    @classmethod
    def ensure_child_exists(cls, child_id: str) -> Dict[str, Any]:
        """Get existing child or create new one."""
        child = cls.get_child(child_id)
        if not child:
            child = cls.create_child(child_id)
        return child
    
    # =========================================
    # SESSIONS
    # =========================================
    
    @classmethod
    def create_session(cls, child_id: str, game_id: str, 
                       metadata: Optional[Dict] = None) -> Dict[str, Any]:
        """
        Create a new game session.
        
        Args:
            child_id: Anonymous child identifier
            game_id: Game identifier (shape_matcher, memory_cards, color_sort)
            metadata: Optional session metadata
        
        Returns:
            Created session record
        """
        client = cls.get_client()
        
        # Ensure child exists
        cls.ensure_child_exists(child_id)
        
        data = {
            'child_id': child_id,
            'game_id': game_id,
            'metadata': metadata or {}
        }
        
        result = client.table('sessions').insert(data).execute()
        return result.data[0] if result.data else None
    
    @classmethod
    def get_session(cls, session_id: str) -> Optional[Dict[str, Any]]:
        """Get session by ID."""
        client = cls.get_client()
        result = client.table('sessions').select('*').eq('id', session_id).execute()
        return result.data[0] if result.data else None
    
    @classmethod
    def close_session(cls, session_id: str) -> Optional[Dict[str, Any]]:
        """
        Mark session as ended.
        
        Args:
            session_id: Session identifier
        
        Returns:
            Updated session record
        """
        client = cls.get_client()
        
        result = client.table('sessions').update({
            'ended_at': datetime.utcnow().isoformat()
        }).eq('id', session_id).execute()
        
        return result.data[0] if result.data else None
    
    @classmethod
    def get_child_sessions(cls, child_id: str, 
                           from_date: Optional[str] = None,
                           to_date: Optional[str] = None) -> List[Dict[str, Any]]:
        """Get all sessions for a child within date range."""
        client = cls.get_client()
        
        query = client.table('sessions').select('*').eq('child_id', child_id)
        
        if from_date:
            query = query.gte('started_at', from_date)
        if to_date:
            query = query.lte('started_at', to_date)
        
        result = query.order('started_at', desc=True).execute()
        return result.data or []
    
    # =========================================
    # EVENTS
    # =========================================
    
    @classmethod
    def insert_event(cls, event: Dict[str, Any]) -> Dict[str, Any]:
        """Insert a single event."""
        client = cls.get_client()
        result = client.table('events').insert(event).execute()
        return result.data[0] if result.data else None
    
    @classmethod
    def insert_events_batch(cls, events: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """
        Insert multiple events in a batch.
        
        Args:
            events: List of event dictionaries
        
        Returns:
            List of created event records
        """
        client = cls.get_client()
        
        if not events:
            return []
        
        result = client.table('events').insert(events).execute()
        return result.data or []
    
    @classmethod
    def get_session_events(cls, session_id: str) -> List[Dict[str, Any]]:
        """
        Get all events for a session, ordered by timestamp.
        
        Args:
            session_id: Session identifier
        
        Returns:
            List of events ordered by timestamp
        """
        client = cls.get_client()
        
        result = client.table('events')\
            .select('*')\
            .eq('session_id', session_id)\
            .order('ts', desc=False)\
            .execute()
        
        return result.data or []
    
    # =========================================
    # ANALYSES
    # =========================================
    
    @classmethod
    def create_analysis(cls, session_id: str, child_id: str,
                        features: Dict[str, Any], stress_score: int,
                        stress_level: str, confidence: float,
                        explanations: List[Dict[str, str]]) -> Dict[str, Any]:
        """
        Store analysis results for a session.
        
        Args:
            session_id: Session identifier
            child_id: Child identifier
            features: Extracted behavioral features
            stress_score: Computed stress score (0-100)
            stress_level: Stress level (Low/Medium/High)
            confidence: Confidence score (0-1)
            explanations: List of explanation objects
        
        Returns:
            Created analysis record
        """
        client = cls.get_client()
        
        data = {
            'session_id': session_id,
            'child_id': child_id,
            'features': features,
            'stress_score': stress_score,
            'stress_level': stress_level,
            'confidence': confidence,
            'explanations': explanations
        }
        
        result = client.table('analyses').insert(data).execute()
        return result.data[0] if result.data else None
    
    @classmethod
    def get_session_analysis(cls, session_id: str) -> Optional[Dict[str, Any]]:
        """Get analysis for a session."""
        client = cls.get_client()
        
        result = client.table('analyses')\
            .select('*')\
            .eq('session_id', session_id)\
            .order('computed_at', desc=True)\
            .limit(1)\
            .execute()
        
        return result.data[0] if result.data else None
    
    @classmethod
    def get_child_analyses(cls, child_id: str,
                           from_date: Optional[str] = None,
                           to_date: Optional[str] = None,
                           limit: int = 10) -> List[Dict[str, Any]]:
        """Get all analyses for a child."""
        client = cls.get_client()
        
        query = client.table('analyses')\
            .select('*, sessions(game_id, started_at)')\
            .eq('child_id', child_id)
        
        if from_date:
            query = query.gte('computed_at', from_date)
        if to_date:
            query = query.lte('computed_at', to_date)
        
        result = query.order('computed_at', desc=True).limit(limit).execute()
        return result.data or []
    
    # =========================================
    # PARENT REPORTS
    # =========================================
    
    @classmethod
    def create_parent_report(cls, child_id: str, session_id: str,
                             analysis_id: str, report_text: str,
                             report_data: Optional[Dict] = None) -> Dict[str, Any]:
        """Create a parent-friendly report."""
        client = cls.get_client()
        
        data = {
            'child_id': child_id,
            'session_id': session_id,
            'analysis_id': analysis_id,
            'report_text': report_text,
            'report_data': report_data or {}
        }
        
        result = client.table('parent_reports').insert(data).execute()
        return result.data[0] if result.data else None
    
    @classmethod
    def get_session_report(cls, session_id: str) -> Optional[Dict[str, Any]]:
        """Get report for a session."""
        client = cls.get_client()
        
        result = client.table('parent_reports')\
            .select('*')\
            .eq('session_id', session_id)\
            .order('created_at', desc=True)\
            .limit(1)\
            .execute()
        
        return result.data[0] if result.data else None
    
    # =========================================
    # USERS (Authentication)
    # =========================================
    
    @classmethod
    def create_user(cls, email: str, password_hash: str, 
                    name: Optional[str] = None) -> Optional[Dict[str, Any]]:
        """Create a new user account."""
        client = cls.get_client()
        
        data = {
            'email': email,
            'password_hash': password_hash,
            'name': name
        }
        
        result = client.table('users').insert(data).execute()
        return result.data[0] if result.data else None
    
    @classmethod
    def get_user_by_email(cls, email: str) -> Optional[Dict[str, Any]]:
        """Get user by email address."""
        client = cls.get_client()
        
        result = client.table('users')\
            .select('*')\
            .eq('email', email)\
            .limit(1)\
            .execute()
        
        return result.data[0] if result.data else None
    
    @classmethod
    def get_user_by_id(cls, user_id: str) -> Optional[Dict[str, Any]]:
        """Get user by ID."""
        client = cls.get_client()
        
        result = client.table('users')\
            .select('*')\
            .eq('id', user_id)\
            .limit(1)\
            .execute()
        
        return result.data[0] if result.data else None
    
    @classmethod
    def update_user_last_login(cls, user_id: str) -> None:
        """Update user's last login timestamp."""
        client = cls.get_client()
        
        client.table('users').update({
            'last_login': datetime.utcnow().isoformat()
        }).eq('id', user_id).execute()
    
    @classmethod
    def get_user_children(cls, user_id: str) -> List[Dict[str, Any]]:
        """Get all children for a user."""
        client = cls.get_client()
        
        result = client.table('children')\
            .select('*')\
            .eq('user_id', user_id)\
            .order('created_at', desc=False)\
            .execute()
        
        return result.data or []
    
    @classmethod
    def create_child_for_user(cls, user_id: str, name: str) -> Optional[Dict[str, Any]]:
        """Create a named child profile for a user."""
        client = cls.get_client()
        
        data = {
            'user_id': user_id,
            'name': name
        }
        
        result = client.table('children').insert(data).execute()
        return result.data[0] if result.data else None
