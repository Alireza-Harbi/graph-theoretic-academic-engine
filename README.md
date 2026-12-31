# Graph-Theoretic Academic Engine

A C++17 scheduler for a course catalog. The same native executable powers
the terminal and a React dashboard. It answers three different questions.

- Which exams need separate slots because a student takes both courses?
- Which weekly meetings overlap, and how many rooms do they need at peak use?
- Which prerequisites are missing, and does the curriculum have a valid order?

## Run the C++ engine

Use GNU Make and a C++17 compiler on Linux or WSL. Run from the project root.

```sh
make
./build/academic
./build/academic data.csv CHEM-101 ART-101
./build/academic data.csv --where 'CS-101 AND NOT ART-101'
./build/academic --state < data.csv
```

The first query prints a schedule. The sample has 12 students, 9 courses and
31 enrollments. It needs exactly four exam slots under the shared-enrollment
rule. The JSON report includes four pairwise conflicting courses as a witness.
A valid four-slot assignment supplies the matching upper bound.

The path query finds **CHEM-101 → CS-101 → ART-101**. The two endpoints share
no students. Only a direct edge forces two exams apart. The path and roster
queries skip the maximum-clique computation.

The roster filter prints matching student IDs. Use uppercase course codes
and parentheses. The parser evaluates NOT before AND before OR. Each
course name tests enrollment, regardless of grade.

## Explore the web app

Install Node.js 22 or 24 and npm in the same environment as Make and g++.

```sh
npm ci
npm run dev
```

Open [the local dashboard](http://127.0.0.1:3000). For production assets
run `npm run build` and then `npm start` on the same machine.

| Section | Try this |
| --- | --- |
| Dashboard | Check the peak room count, weekly overlaps and prerequisite order. |
| Students | Look up a student, inspect their week and review missing courses. |
| Courses | Check an exam slot or edit a class time. |
| Impact Analysis | Preview dropping CHEM-101 for student 1011 without saving changes. |
| Chromatic Solver | Explore a shortest path and inspect the maximum clique. |

This is a local, single-user project. The CLI only reads data. The web app
writes changes to `data.csv` and stores local notes beside it in
`student_notes.json`. Use a separate folder for experiments.

```sh
mkdir -p build/demo
cp data.csv build/demo/data.csv
DATA_CSV_PATH=build/demo/data.csv npm run dev
```

Use a six-column CSV with the supplied header. Student IDs have 4–7 digits.
Weekly meetings and prerequisites use semicolon separators. A course without
enrollments keeps a row with blank student ID, name and grade. A student
with no remaining enrollments drops out of this CSV-based roster.

## Read the implementation

| Area | Technique | Source |
| --- | --- | --- |
| CSV and grades | Validation, roster indexes and per-student grades | [DataLoader.cpp](cpp/DataLoader.cpp) · [grade format](docs/grade-format.md) |
| Exam conflicts | Hash sets, BFS and deterministic tie breaking | [GraphEngine.cpp](cpp/GraphEngine.cpp) |
| Slot bounds | DSATUR priority queue, Bron–Kerbosch and witness verification | [Worked example](docs/exam-conflicts.md) |
| Weekly timetable | Sorted events and active intervals | [RoomCounter.cpp](cpp/RoomCounter.cpp) · [AcademicAnalysis.cpp](cpp/AcademicAnalysis.cpp) |
| Curriculum | Kahn's algorithm, longest chain and DFS cycle detection | [PrerequisiteEngine.cpp](cpp/PrerequisiteEngine.cpp) |
| Roster filters | Recursive descent and Boolean expression trees | [LogicEngine.cpp](cpp/LogicEngine.cpp) |
| Web integration | CSV edits, native process and previews | [engine.ts](src/engine.ts) · [server.ts](server.ts) |
| Interactive paths | Local BFS on the enrollment graph | [conflicts.ts](src/graph/conflicts.ts) |

The Express server passes a CSV snapshot to the native program through
standard input. Each request uses one process at a time. React uses the
returned report and traces paths locally when the selection changes.
The optional Emscripten build (`bash build_wasm.sh`) writes standalone bindings
under `build/`. The web server always uses the native executable.

## Assumptions and limits

- Each distinct course needs one exam slot. Slots have no room or staff limits.
  The room count concerns weekly classes. Back-to-back meetings can use one room.
- Prerequisite checks use enrollment as a proxy. The CSV has no historical
  transcript. A missing course or a cycle prevents a complete topological order.
- A verified coloring gives an upper bound. Equal clique and coloring bounds
  certify the minimum. With a gap, a smaller schedule may still exist.
- Exact maximum-clique search can take exponential time. The web bridge
  times out after 15 seconds per native report. This setup targets small catalogs.

## Test

```sh
make test
npm run lint
npm test
npm run build
```

The first command runs the native and CLI tests alone. The npm suite includes
them and adds browser-data and API-level checks. To compare two source trees,
run `bash cpp/tests/compare.sh /path/to/before /path/to/after`. It checks every
one of the 32,768 simple undirected graphs on six labeled vertices for valid
and identical DSATUR assignments across both versions.

## Author

Alireza Harbi · Computer Engineering, SUTIC
