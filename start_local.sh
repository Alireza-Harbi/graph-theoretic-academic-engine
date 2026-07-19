#!/bin/bash
# Local Execution Master Script
# This runs the application completely locally, without any AI API keys.

echo "=========================================================="
echo "    Academic Engine - Local Startup  -  "
echo "=========================================================="

# Ensure Emscripten environment is sourced if installed via emsdk
if [ -f "$HOME/emsdk/emsdk_env.sh" ]; then
  source "$HOME/emsdk/emsdk_env.sh"
elif [ -f "./emsdk/emsdk_env.sh" ]; then
  source "./emsdk/emsdk_env.sh"
fi

# 1. Install Node dependencies
echo "[1/3] Installing NPM dependencies..."
npm install

# 2. Check for Emscripten and build WASM if available
echo "[2/3] Checking for Emscripten (C++ Compiler)..."
if command -v emcc &> /dev/null
then
    echo "      emcc found! Building C++ algorithms to WASM..."
    bash build_wasm.sh
else
    echo "      emcc NOT found."
    echo "      The app will fall back to the TypeScript replica of your C++ logic."
    echo "      To run the actual C++ files, please install Emscripten SDK and run this script again."
    echo "      Instructions: https://emscripten.org/docs/getting_started/downloads.html"
fi

# 3. Start the application
echo "[3/3] Starting the local Express + React application..."
echo "      Navigate to http://localhost:3000 in your browser."
echo "      (Press Ctrl+C to stop)"
npm run dev
