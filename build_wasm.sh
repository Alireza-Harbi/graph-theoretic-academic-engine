#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
mkdir -p build
em++ -std=c++17 -O2 --bind -fexceptions \
  cpp/WasmBindings.cpp cpp/GraphEngine.cpp cpp/PrerequisiteEngine.cpp \
  cpp/RoomCounter.cpp cpp/DataLoader.cpp cpp/JsonSerializer.cpp \
  -sMODULARIZE=1 -sEXPORT_ES6=1 -sEXPORT_NAME=EngineModule \
  -sALLOW_MEMORY_GROWTH=1 -o build/engine.js
