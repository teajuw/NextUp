"""
Color extraction from album art using ColorThief.

Extracts dominant colors for UI theming.
"""

import io
import requests
from colorthief import ColorThief
from typing import Optional


def extract_colors_from_url(image_url: str, timeout: int = 5) -> Optional[dict]:
    """
    Extract color palette from an image URL.

    Args:
        image_url: URL of the image (album cover)
        timeout: Request timeout in seconds

    Returns:
        Dict with color values or None on failure:
        {
            "dominant": "#rrggbb",      # Most dominant color
            "vibrant": "#rrggbb",       # Brightest/most saturated
            "darkMuted": "rgb(r,g,b)",  # Darkened for background
            "palette": ["#rrggbb", ...] # Top 5 colors
        }
    """
    try:
        # Download image
        response = requests.get(image_url, timeout=timeout)
        response.raise_for_status()

        # Load into ColorThief
        img_data = io.BytesIO(response.content)
        ct = ColorThief(img_data)

        # Get dominant color
        dominant = ct.get_color(quality=1)

        # Get palette (top 5 colors)
        palette = ct.get_palette(color_count=5, quality=1)

        # Find most vibrant (highest saturation)
        def saturation(rgb):
            r, g, b = rgb
            max_c = max(r, g, b)
            min_c = min(r, g, b)
            if max_c == 0:
                return 0
            return (max_c - min_c) / max_c

        vibrant = max(palette, key=saturation)

        # Create darkened version for background (multiply by 0.35)
        dark_muted = tuple(int(c * 0.35) for c in dominant)

        return {
            "dominant": rgb_to_hex(dominant),
            "vibrant": rgb_to_hex(vibrant),
            "darkMuted": f"rgb({dark_muted[0]}, {dark_muted[1]}, {dark_muted[2]})",
            "palette": [rgb_to_hex(c) for c in palette]
        }

    except Exception as e:
        print(f"Color extraction failed: {e}")
        return None


def rgb_to_hex(rgb: tuple) -> str:
    """Convert RGB tuple to hex string."""
    return f"#{rgb[0]:02x}{rgb[1]:02x}{rgb[2]:02x}"


def extract_colors_from_file(image_path: str) -> Optional[dict]:
    """
    Extract color palette from a local image file.

    Args:
        image_path: Path to image file

    Returns:
        Same format as extract_colors_from_url
    """
    try:
        ct = ColorThief(image_path)
        dominant = ct.get_color(quality=1)
        palette = ct.get_palette(color_count=5, quality=1)

        def saturation(rgb):
            r, g, b = rgb
            max_c = max(r, g, b)
            min_c = min(r, g, b)
            if max_c == 0:
                return 0
            return (max_c - min_c) / max_c

        vibrant = max(palette, key=saturation)
        dark_muted = tuple(int(c * 0.35) for c in dominant)

        return {
            "dominant": rgb_to_hex(dominant),
            "vibrant": rgb_to_hex(vibrant),
            "darkMuted": f"rgb({dark_muted[0]}, {dark_muted[1]}, {dark_muted[2]})",
            "palette": [rgb_to_hex(c) for c in palette]
        }

    except Exception as e:
        print(f"Color extraction failed: {e}")
        return None
