# Graph-Theoretic Academic Management Engine

Which exams must run at different times? Two courses conflict when at least
one student takes both. The scheduler assigns each course an exam slot and
shows which constraints force the result.

## Try the graph

### Web app

Use Node.js 22 or 24 and npm. Run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open **[Chromatic Solver](http://localhost:3000)** from the top navigation.
Choose a pair under **Exam conflicts**. The graph highlights a shortest chain
and the table lists each course's direct neighbors.

| From | To | What to look for in the sample |
| --- | --- | --- |
| CHEM-101 | CS-101 | One edge. The exams must use different slots. |
| CHEM-101 | ART-101 | Two edges through CS-101. The endpoints can share a slot if other constraints allow. |
| CHEM-101 | MATH-102 | No path. The courses belong to separate components. |

The server reads and writes `data.csv` in the project root. Set `DATA_CSV_PATH`
to a working copy before testing enrollment edits. Course pair queries run in
the browser and never change the CSV. For a production build use
`npm run build` followed by `npm start`.

### C++17 command line

Use Bash with g++ on Linux or WSL. This route needs no Node.js packages.
The program reads the input file without modifying it.

```sh
bash scripts/build_native.sh
./build/academic
./build/academic data.csv CHEM-101 ART-101
```

The first run lists the exam slots. The second prints a shortest conflict path.
A path query skips coloring and maximum-clique search. For a small example
try `tests/fixtures/paths.csv`. Malformed rows and unknown course codes produce
errors. A valid pair in separate components produces an empty path.

## How the pieces fit

| Question | Technique | Start here |
| --- | --- | --- |
| Which exams share students? | Adjacency lists and hash sets | [Graph construction](src/graph/conflicts.ts) |
| How are two courses connected? | Breadth-first search | [Interactive graph](src/components/ChromaticTab.tsx) |
| Which exam takes the next slot? | DSATUR with a max-heap | [C++ coloring](cpp/GraphEngine.cpp) |
| Could fewer slots work? | Bron–Kerbosch clique bound | [Bounds and worked example](docs/exam-conflicts.md) |
| In what order can courses be taken? | Directed prerequisites and topological sorting | [Prerequisite analysis](cpp/PrerequisiteEngine.cpp) |
| How are grades stored? | CSV validation | [Grade format](docs/grade-format.md) |

React calls an Express API. The server tries the bundled WebAssembly solver
and checks the coloring. If that fails, it uses Welsh–Powell in TypeScript.
The browser and server share the same TypeScript graph builder. The C++
executable is a separate entry point.

### Rebuilding the web solver

The repository includes a precompiled WebAssembly module. After editing C++,
run `bash build_wasm.sh` with Emscripten's `em++` on your path, then restart
the dev server or rerun the production build. The native binary and the
bundled web module are built separately.

### Tests

```sh
npm run lint
npm test
```

The full suite uses Node, Bash and g++. For just the native graph and CLI
tests, run `bash scripts/test_cpp_coloring.sh` and `bash scripts/test_native_cli.sh`.

## Author

Alireza Harbi - Computer Engineering, SUTIC
