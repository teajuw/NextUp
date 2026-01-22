"""SQLAlchemy models for track data."""

from datetime import datetime
from sqlalchemy import create_engine, Column, Integer, String, Float, Text, DateTime, Index
from sqlalchemy.orm import declarative_base, sessionmaker
from pathlib import Path

DB_PATH = Path(__file__).parent.parent.parent / "tracks.db"
Base = declarative_base()


class Track(Base):
    __tablename__ = "tracks"

    id = Column(Integer, primary_key=True)
    filepath = Column(String, nullable=False, unique=True)
    filename = Column(String, nullable=False)
    title = Column(String)
    artist = Column(String)

    # Audio features
    bpm = Column(Float)
    key = Column(String)           # Musical key (e.g., "C major")
    camelot = Column(String)       # Camelot notation (e.g., "8B")
    energy = Column(Float)         # 0.0 to 1.0
    duration = Column(Float)       # seconds

    # Structure (stored as JSON string)
    structure = Column(Text)       # [{"label": "intro", "start": 0.0, "end": 32.0}, ...]

    # Waveform peaks for visualization (500 values, 0-1)
    peaks = Column(Text)           # JSON array of floats

    # Metadata
    genre = Column(String)
    album = Column(String)
    year = Column(Integer)
    source_folder = Column(String)  # folder this was imported from
    analyzed_at = Column(DateTime, default=datetime.utcnow)

    # Indexes for fast sorting/filtering
    __table_args__ = (
        Index('idx_bpm', 'bpm'),
        Index('idx_camelot', 'camelot'),
        Index('idx_artist', 'artist'),
        Index('idx_energy', 'energy'),
    )

    def __repr__(self):
        return f"<Track {self.artist} - {self.title} ({self.camelot}, {self.bpm} BPM)>"


def get_engine():
    return create_engine(f"sqlite:///{DB_PATH}")


def get_session():
    engine = get_engine()
    Session = sessionmaker(bind=engine)
    return Session()


def init_db():
    """Create all tables."""
    engine = get_engine()
    Base.metadata.create_all(engine)
    print(f"Database initialized at {DB_PATH}")


if __name__ == "__main__":
    init_db()
