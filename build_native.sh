#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
mkdir -p build
"${CXX:-g++}" -std=c++17 -O2 -Wall -Wextra -Wpedantic \
  cpp/Main.cpp cpp/DataLoader.cpp cpp/GraphEngine.cpp -o build/academic
