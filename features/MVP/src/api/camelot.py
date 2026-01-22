"""Camelot wheel utilities for key compatibility."""

# Camelot wheel is a circle of 12 positions (1-12)
# Each position has A (minor) and B (major) variants
# Compatible keys: same number, +/-1 number, or A<->B at same number


def parse_camelot(code: str | None) -> tuple[int, str] | None:
    """Parse Camelot code like '8A' into (8, 'A')."""
    if not code or code == "?":
        return None
    code = code.strip().upper()
    if len(code) < 2:
        return None
    try:
        num = int(code[:-1])
        letter = code[-1]
        if 1 <= num <= 12 and letter in ('A', 'B'):
            return (num, letter)
    except ValueError:
        pass
    return None


def get_camelot_distance(code_a: str | None, code_b: str | None) -> int | None:
    """Get distance between two Camelot codes (0 = same, 1 = neighbor)."""
    parsed_a = parse_camelot(code_a)
    parsed_b = parse_camelot(code_b)

    if not parsed_a or not parsed_b:
        return None

    num_a, letter_a = parsed_a
    num_b, letter_b = parsed_b

    # Distance on the wheel (circular, 1-12)
    num_diff = min(abs(num_a - num_b), 12 - abs(num_a - num_b))

    # Same position, different mode (A<->B) counts as 1
    mode_diff = 0 if letter_a == letter_b else 1

    # If same number but different mode, distance is 1
    if num_diff == 0:
        return mode_diff

    # Otherwise, return number distance (mode change adds complexity but not distance)
    return num_diff


def are_keys_compatible(code_a: str | None, code_b: str | None) -> bool:
    """Check if two keys are compatible for mixing (distance <= 1)."""
    dist = get_camelot_distance(code_a, code_b)
    if dist is None:
        return False
    return dist <= 1
