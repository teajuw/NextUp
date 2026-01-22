"""Pydantic models for API."""

from pydantic import BaseModel


class TrackOut(BaseModel):
    id: int
    filename: str
    title: str | None
    artist: str | None
    bpm: float | None
    key: str | None
    camelot: str | None
    energy: float | None
    duration: float | None
    structure: str | None = None  # JSON string of segments
    peaks: str | None = None      # JSON array of waveform peaks
    genre: str | None = None
    album: str | None = None
    year: int | None = None
    source_folder: str | None = None

    class Config:
        from_attributes = True


class CompareRequest(BaseModel):
    track_a_id: int
    track_b_id: int


class CompareResult(BaseModel):
    track_a: TrackOut
    track_b: TrackOut
    bpm_diff: float
    key_compatible: bool
    camelot_distance: int | None
    explanation: str | None


class ExplainRequest(BaseModel):
    track_a_id: int
    track_b_id: int
