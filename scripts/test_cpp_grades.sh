#!/usr/bin/env bash
set -euo pipefail

project_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
grade_test_binary="$(mktemp "${TMPDIR:-/tmp}/academic-grade-tests.XXXXXX")"
grade_test_csv="$(mktemp "${TMPDIR:-/tmp}/academic-grade-data.XXXXXX.csv")"

cleanup() {
  rm -f "$grade_test_binary" "$grade_test_csv"
}
trap cleanup EXIT

g++ \
  -std=c++17 \
  -Wall \
  -Wextra \
  -Wpedantic \
  -I"$project_root/cpp" \
  "$project_root/cpp/tests/GradeTests.cpp" \
  "$project_root/cpp/DataLoader.cpp" \
  -o "$grade_test_binary"

"$grade_test_binary" \
  "$project_root/tests/fixtures/grade-cases.tsv" \
  "$grade_test_csv"
