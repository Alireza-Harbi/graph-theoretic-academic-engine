#!/usr/bin/env bash
set -euo pipefail

# Append emsdk auto-source to ~/.bashrc if not present
if ! grep -q "emsdk_env.sh" "$HOME/.bashrc" 2>/dev/null; then
  cat >> "$HOME/.bashrc" <<'BASH_EMSDK'
# Auto-source Emscripten SDK if present
if [ -f "$HOME/emsdk/emsdk_env.sh" ]; then
  source "$HOME/emsdk/emsdk_env.sh"
fi
BASH_EMSDK
  echo "Appended emsdk sourcing to ~/.bashrc"
else
  echo "emsdk sourcing already present in ~/.bashrc"
fi

# Source it for the current session if available
if [ -f "$HOME/emsdk/emsdk_env.sh" ]; then
  # shellcheck disable=SC1090
  source "$HOME/emsdk/emsdk_env.sh"
  echo "Sourced emsdk_env.sh in current session"
else
  echo "emsdk not present at $HOME/emsdk"
fi
