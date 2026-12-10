#!/usr/bin/env bash
set -e

# Build script for typoCV
# Reads from user inputs (or specified input) and compiles HTML via render_bridge.js

INPUT="user/cv.json"
TEMPLATE="swiss_grid_en"
PRESET=""
LOCALE=""
TAGS=""
INCLUDE=""
EXCLUDE=""
OUT_DIR="user/out"
PDF_FLAG=""

while [[ "$#" -gt 0 ]]; do
  case $1 in
    --input) INPUT="$2"; shift ;;
    --template) TEMPLATE="$2"; shift ;;
    --preset) PRESET="$2"; shift ;;
    --locale) LOCALE="$2"; shift ;;
    --tags) TAGS="$2"; shift ;;
    --include) INCLUDE="$2"; shift ;;
    --exclude) EXCLUDE="$2"; shift ;;
    --out-dir) OUT_DIR="$2"; shift ;;
    --pdf) PDF_FLAG="--pdf" ;;
    *) echo "Unknown parameter passed: $1" >&2; exit 1 ;;
  esac
  shift
done

# Ensure user CV exists (initialize if missing)
if [ ! -f "$INPUT" ]; then
  if [ "$INPUT" = "user/cv.json" ]; then
    echo "$INPUT not found. Initializing from example..."
    ./scripts/init_user.sh
  else
    echo "Error: Input CV not found at $INPUT" >&2
    exit 1
  fi
fi

NODE_ARGS=("--input" "$INPUT" "--template" "$TEMPLATE" "--out-dir" "$OUT_DIR")

if [ -n "$PRESET" ]; then
  NODE_ARGS+=("--preset" "$PRESET")
fi
if [ -n "$LOCALE" ]; then
  NODE_ARGS+=("--locale" "$LOCALE")
fi
if [ -n "$TAGS" ]; then
  NODE_ARGS+=("--tags" "$TAGS")
fi
if [ -n "$INCLUDE" ]; then
  NODE_ARGS+=("--include" "$INCLUDE")
fi
if [ -n "$EXCLUDE" ]; then
  NODE_ARGS+=("--exclude" "$EXCLUDE")
fi
if [ -n "$PDF_FLAG" ]; then
  NODE_ARGS+=("$PDF_FLAG")
fi

echo "Building CV with template '$TEMPLATE' from '$INPUT'..."
node scripts/render_bridge.js "${NODE_ARGS[@]}"
