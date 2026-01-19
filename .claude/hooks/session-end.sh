#!/bin/bash
# Session End Hook - auto-commit if there are changes

PROJECT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$PROJECT_DIR"

BRANCH=$(git branch --show-current 2>/dev/null)
DATE=$(date '+%Y-%m-%d')

echo "=== SESSION END ==="
echo "Branch: $BRANCH"

# Check for uncommitted changes
if [ -n "$(git status --porcelain 2>/dev/null)" ]; then
    echo "Uncommitted changes detected."

    # Check if MEMORY.md was modified
    if git status --porcelain | grep -q "MEMORY.md"; then
        echo "MEMORY.md was updated - good!"
    else
        echo "WARNING: MEMORY.md was NOT updated this session."
    fi

    # Auto-commit changes
    echo "Auto-committing changes..."
    git add -A
    git commit -m "$BRANCH: session end auto-commit ($DATE)

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"

    echo "Changes committed."
else
    echo "No changes to commit."
fi

echo "=== SESSION COMPLETE ==="
