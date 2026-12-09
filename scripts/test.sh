#!/usr/bin/env bash
set -e

echo "Running typoCV unit test suite..."
npm test

echo "Running integration smoke build test..."
# Initialize user CV if needed
./scripts/init_user.sh

# Test building default CV with PDF export
./scripts/build.sh --template swiss_grid_en --pdf --out-dir user/out

# Test building with clean_editorial template & tags and PDF export
./scripts/build.sh --template clean_editorial --tags js --pdf --out-dir user/out

# Test building with editorial_folio template and PDF export
./scripts/build.sh --template editorial_folio --pdf --out-dir user/out

# Test building with mono_index template and PDF export
./scripts/build.sh --template mono_index --pdf --out-dir user/out

# Test building with patch_board template and PDF export
./scripts/build.sh --template patch_board --pdf --out-dir user/out

# Test building with studio_patch template and PDF export
./scripts/build.sh --template studio_patch --pdf --out-dir user/out

# Test building with tty_term template and PDF export
./scripts/build.sh --template tty_term --pdf --out-dir user/out

echo "All tests and smoke builds passed successfully!"
