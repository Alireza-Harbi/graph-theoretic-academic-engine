#!/usr/bin/env bash
set -euo pipefail
if [[ $# != 2 ]]; then
    echo "Usage: bash compare.sh path/to/original path/to/updated" >&2
    exit 2
fi
here="$(cd "$(dirname "$0")" && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
run() {
    "${CXX:-g++}" -std=c++17 -O2 -I"$1/cpp" "$here/six_vertices.cpp" "$1/cpp/GraphEngine.cpp" -o "$tmp/$2"
    "$tmp/$2" > "$tmp/$2.txt"
    test "$(wc -l < "$tmp/$2.txt")" -eq 32768
}
run "$1" before
run "$2" after
cmp "$tmp/before.txt" "$tmp/after.txt"
echo 'All 32,768 labeled six-vertex graphs have valid, identical color assignments.'
