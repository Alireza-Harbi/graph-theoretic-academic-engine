# Graph-Theoretic Academic Management Engine

## Overview

This repository was created to address the practical needs of university scheduling through graph-theoretic methods. It brings a structured, mathematical approach to resolving course conflicts, classroom allocation, and prerequisite compliance using a combination of discrete mathematics and programmatic tooling.

The system is designed for academic decision-makers who need transparent, defensible results rather than opaque scheduling heuristics. It converts traditional academic constraints into graph models and then computes valid schedules and course groupings that respect the underlying academic structure.

## System Architecture

The application is built as a three-layer system: a React-based user interface, a Node.js Express bridge, and a native C++ engine. The browser UI collects scheduling inputs and displays results. The Express server forwards requests and translates them into the form expected by the C++ binary. The native engine performs the graph computations and returns structured answers.

Data flows from the React UI through the Express/Node bridge and into the compiled C++ binary, which is executed via `child_process`. This keeps the interface responsive while allowing the heavy graph computations to run in compiled code.

## Mathematical Core

At the heart of the system are three core graph algorithms:

- DSATUR for computing valid vertex colorings and an upper bound on the required number of non-conflicting exam slots.
- Bron-Kerbosch for finding maximal cliques, used to identify groups of courses that cannot share a time slot.
- Directed Acyclic Graph (DAG) analysis for processing prerequisite relationships and ordering courses according to dependency constraints.

Together, these algorithms produce valid schedules and rigorous bounds on the chromatic number, identify conflicting course clusters, and maintain prerequisite sequencing. Optimality is reported only when the maximum-clique lower bound equals the coloring upper bound.

## Quick Start / Installation

From WSL, run the following commands in the project root:

```bash
cd cpp
g++ -std=c++17 -O2 -o engine NativeEngine.cpp
cd ..
npm install
npm run dev
```

This compiles the native C++ engine and starts the development server.

## Author

Author: Alireza Harbi - Computer Engineering, SUTIC
