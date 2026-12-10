#!/usr/bin/env bash
set -e

echo "Running typoCV unit test suite..."
npm test

echo "Running integration smoke build test..."
# Initialize user CV if needed
./scripts/init_user.sh

TEMPLATES=(
  "swiss_grid_de"
  "swiss_grid_en"
  "clean_editorial_de"
  "clean_editorial_en"
  "editorial_folio_de"
  "editorial_folio_en"
  "mono_index_de"
  "mono_index_en"
  "patch_board_de"
  "patch_board_en"
  "studio_patch_de"
  "studio_patch_en"
  "tty_term_de"
  "tty_term_en"
)

for tpl in "${TEMPLATES[@]}"; do
  # echo "Building template: $tpl with PDF export..."
  # ./scripts/build.sh --template "$tpl" --pdf --out-dir user/out

  echo "Building template: $tpl..."
  ./scripts/build.sh --template "$tpl" --out-dir user/out
done

echo "All tests and smoke builds passed successfully!"
