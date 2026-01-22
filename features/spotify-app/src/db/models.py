"""SQLAlchemy models for Spotify DJ app."""

from datetime import datetime
from sqlalchemy import create_engine, Column, Integer, String, Float, Text, Boolean, DateTime
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

Base = declarative_base()

# Database path
DB_PATH = "spotify_dj.db"


class Track(Base):
    """Track with Spotify metadata and our analysis."""
    __tablename__ = "tracks"

    # Spotify identifiers
    spotify_id = Column(String, primary_key=True)
    spotify_name = Column(String)
    spotify_artist = Column(String)
    spotify_artist_id = Column(String)
    spotify_duration_ms = Column(Integer)
    spotify_album = Column(String)
    spotify_album_art = Column(String)  # URL to album artwork

    # YouTube matching
    youtube_id = Column(String)
    youtube_match_confidence = Column(String)  # "high", "low", "failed"
    duration_match = Column(Boolean)  # Spotify vs YouTube within 5%

    # Local file
    local_path = Column(String)  # songs/{spotify_id}.mp3

    # Analysis (from librosa)
    bpm = Column(Float)
    key = Column(String)  # "F minor"
    camelot = Column(String)  # "4A"
    energy = Column(Float)  # 0-1 (RMS)
    duration = Column(Float)  # seconds
    peaks = Column(Text)  # JSON array (500 floats)
    structure = Column(Text)  # JSON [{label, start, end}, ...]

    # Genre (from Spotify artist API)
    genre_artist = Column(Text)  # JSON array

    # Analysis sources (which library was used for each feature)
    analysis_sources = Column(Text)  # JSON {"bpm": "madmom", "key": "essentia", ...}

    # Metadata
    analyzed_at = Column(DateTime)
    analysis_status = Column(String, default="pending")  # pending, analyzing, complete, failed
    analysis_error = Column(String)  # Error message if failed


class User(Base):
    """Spotify user with OAuth tokens."""
    __tablename__ = "users"

    spotify_id = Column(String, primary_key=True)
    display_name = Column(String)
    email = Column(String)
    access_token = Column(String)
    refresh_token = Column(String)
    token_expires_at = Column(DateTime)
    is_premium = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    last_login = Column(DateTime)


class Artist(Base):
    """Cached artist data from Spotify."""
    __tablename__ = "artists"

    spotify_id = Column(String, primary_key=True)
    name = Column(String)
    genres = Column(Text)  # JSON array
    fetched_at = Column(DateTime, default=datetime.utcnow)


# Database connection
engine = None
SessionLocal = None


def init_db(db_path: str = DB_PATH):
    """Initialize database and create tables."""
    global engine, SessionLocal
    engine = create_engine(f"sqlite:///{db_path}", echo=False)
    Base.metadata.create_all(engine)
    SessionLocal = sessionmaker(bind=engine)
    return engine


def get_session():
    """Get a database session."""
    if SessionLocal is None:
        init_db()
    return SessionLocal()
