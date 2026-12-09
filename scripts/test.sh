#!/usr/bin/env bash
set -e

echo "Running typoCV unit test suite..."
npm test

echo "Running integration smoke build test..."
# Initialize user CV if needed
./scripts/init_user.sh

# Test building default CV
./scripts/build.sh --template swiss_grid_en --out-dir user/out

# Test building default CV with PDF export
./scripts/build.sh --template swiss_grid_en --pdf --out-dir user/out

# Test building with clean_editorial template & tags and PDF export
./scripts/build.sh --template clean_editorial --tags js --pdf --out-dir user/out

echo "All tests and smoke builds passed successfully!"
