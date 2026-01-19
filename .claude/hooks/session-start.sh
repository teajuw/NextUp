#!/bin/bash
# Session Start Hook - outputs context for Claude to see

PROJECT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$PROJECT_DIR"

echo "=== SESSION START ==="
echo "Branch: $(git branch --show-current 2>/dev/null || echo 'not a git repo')"
echo "Date: $(date '+%Y-%m-%d %H:%M')"
echo ""

# Find which feature folder we might be working in based on branch
BRANCH=$(git branch --show-current 2>/dev/null)
if [ -d "$PROJECT_DIR/features/$BRANCH" ]; then
    FEATURE_DIR="$PROJECT_DIR/features/$BRANCH"
    echo "=== FEATURE: $BRANCH ==="

    # Show status from MEMORY.md
    if [ -f "$FEATURE_DIR/MEMORY.md" ]; then
        echo "--- Status from MEMORY.md ---"
        head -15 "$FEATURE_DIR/MEMORY.md"
        echo "..."
    fi
    echo ""
fi

echo "=== REMINDER: Read CLAUDE.md and feature MEMORY.md ==="
