#!/usr/bin/env bash
set -e

# Initialize user/cv.json from docs/cv_example.json if it doesn't already exist.
# Respects data sovereignty: never overwrites existing user input files.

USER_CV="user/cv.json"
EXAMPLE_CV="docs/cv_example.json"

if [ -f "$USER_CV" ]; then
  echo "User CV already exists at $USER_CV (skipping initialization)."
else
  if [ ! -f "$EXAMPLE_CV" ]; then
    echo "Error: Example CV not found at $EXAMPLE_CV" >&2
    exit 1
  fi
  mkdir -p user user/media user/output user/out
  cp "$EXAMPLE_CV" "$USER_CV"
  echo "Initialized $USER_CV from $EXAMPLE_CV."
fi
