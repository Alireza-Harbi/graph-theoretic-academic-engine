#!/usr/bin/env bash
set -euo pipefail

project_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
coloring_test_binary="$(mktemp "${TMPDIR:-/tmp}/academic-coloring-tests.XXXXXX")"

cleanup() {
  rm -f "$coloring_test_binary"
}
trap cleanup EXIT

g++ \
  -std=c++17 \
  -Wall \
  -Wextra \
  -Wpedantic \
  -I"$project_root/cpp" \
  "$project_root/cpp/tests/ColoringTests.cpp" \
  "$project_root/cpp/GraphEngine.cpp" \
  -o "$coloring_test_binary"

"$coloring_test_binary"
