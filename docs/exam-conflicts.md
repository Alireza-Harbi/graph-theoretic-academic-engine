# Why two exams conflict

## 1. Build the graph

Read [the small CSV](../tests/fixtures/paths.csv). Student A takes CHEM-101
and CS-101. Student B takes CS-101 and ART-101. Student C takes MATH-102.
EE-201 is listed with no enrollments.

```mermaid
graph LR
    C["CHEM-101"] ---|"Student A"| S["CS-101"]
    S ---|"Student B"| A["ART-101"]
    M["MATH-102"]
    E["EE-201"]
```

Each student's distinct courses form a clique. A hash set keeps a repeated
pair from adding an edge twice. A repeated enrollment never creates a
self-loop. A course with no classmates still needs a slot.

## 2. Trace one shortest path

Run `./build/academic tests/fixtures/paths.csv CHEM-101 ART-101`.

Breadth-first search (BFS) visits courses in waves. Starting at the
destination makes the route easy to reconstruct.

| Queue front | Newly discovered | Distance to ART-101 |
| --- | --- | --- |
| Start | ART-101 | 0 |
| ART-101 | CS-101 | 1 |
| CS-101 | CHEM-101 | 2 |

Now walk from CHEM-101 to a neighbor of distance 1, then to distance 0.
If several choices move one step closer, take the alphabetically smallest
code. That rule gives the same route even if the input rows are shuffled.
The graph is undirected, so the reverse search is valid.

Only a distance of **one** forces different slots for the pair. A distance
of zero means the same course. A missing distance means separate components.
These are exam constraints. A weekly classroom overlap is a different question.

## 3. Assign slots

DSATUR first chooses the course with the most **distinct colors** already
visible on its neighbors. It breaks ties using the most uncolored neighbors,
then the smallest course code. It assigns the first available color.

| Step | Course | Reason | Slot |
| --- | --- | --- | --- |
| 1 | CS-101 | All saturations are zero. CS-101 has two neighbors. | 1 |
| 2 | ART-101 | Both endpoints see slot 1. ART-101 wins the tie. | 2 |
| 3 | CHEM-101 | Its only neighbor occupies slot 1. | 2 |
| 4–5 | EE-201, MATH-102 | Each is isolated. | 1 |

The heap holds snapshots. When a course receives a color, only its uncolored
neighbors need new priorities. Their uncolored degree drops by exactly one,
even if the new color was already visible. An entry with an old degree is
therefore stale. Discard it. Also discard entries for courses already colored.

## 4. Check the answer

The edge CS-101 to ART-101 proves one slot cannot work. The table gives a
valid two-slot assignment. Both bounds equal 2, so the solution is optimal
under the shared-enrollment model. For an odd cycle with five vertices the
clique lower bound is 2 and the coloring uses 3. The two bounds alone leave
a gap. The app reports that gap.

## 5. What costs time?

Let V be the number of courses, E the number of distinct conflict edges,
and k the number of distinct courses for a student. Assume bounded course
codes and expected constant-time hash operations.

| Stage | Time | Extra space |
| --- | --- | --- |
| Add one student's r records | O(r + k²) | O(k) beyond the graph |
| BFS and path reconstruction | O(V + E) | O(V) |
| Native DSATUR | O((V + E) log(V + 2)) | O(V + E) including old heap entries |
| Exact maximum clique | Exponential in the worst case | Depends on the recursive candidate sets |

The heap receives V initial entries and one update per edge. Finding the
first free color costs at most one more check than the current degree. Across
all vertices that work is linear in V + E. A faster coloring step does not
remove the separate maximum-clique cost.

## 6. Try one change

Copy the fixture. Add a new student enrolled in both CHEM-101 and ART-101,
with a separate CSV row for each course. Predict the answers before running
the two commands again.

<details>
<summary>Check the prediction</summary>

The shortest path now has one edge. All three courses form a triangle.
Its clique forces three slots, and the coloring achieves three.

</details>

## 7. Check a certificate in the dashboard

Open Chromatic Solver with the main sample CSV. Look up each course listed
under **Why these slots?** in the neighbors table. Each of the four courses
has the other three as neighbors, so a three-slot solution is impossible.
Then check that no two neighbors share a slot. The native engine performs
both checks before it returns the report.

The dashboard's **Peak rooms** number answers a separate question. It counts
concurrent weekly class meetings, not the number of exam colors. If a class
ends at 10:00 and the next one begins at 10:00, the end event is processed
first. The same room can serve both classes.
