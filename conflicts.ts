export type ConflictAdjacency = Map<string, Set<string>>;

export function buildConflictAdjacency(
  courseCodes: string[],
  studentCourseGroups: string[][],
): ConflictAdjacency {
  const adjacency = new Map<string, Set<string>>();
  courseCodes.forEach((courseCode) => adjacency.set(courseCode, new Set()));

  for (const group of studentCourseGroups) {
    const uniqueCourses = [...new Set(group)].filter((courseCode) => adjacency.has(courseCode));
    for (let left = 0; left < uniqueCourses.length; left += 1) {
      for (let right = left + 1; right < uniqueCourses.length; right += 1) {
        const leftCourse = uniqueCourses[left];
        const rightCourse = uniqueCourses[right];
        adjacency.get(leftCourse)!.add(rightCourse);
        adjacency.get(rightCourse)!.add(leftCourse);
      }
    }
  }

  return adjacency;
}

// Edges are undirected. Search backwards so we can reconstruct the smallest
// shortest path by choosing the smallest next code one level closer to "to".
export function shortestConflictPath(
  graph: ConflictAdjacency,
  from: string,
  to: string,
): string[] {
  for (const code of [from, to]) {
    if (!graph.has(code)) throw new Error(`Unknown course '${code}'`);
  }

  const distance = new Map([[to, 0]]);
  const queue = [to];
  for (let head = 0; head < queue.length && !distance.has(from); head++) {
    const here = queue[head];
    for (const neighbor of graph.get(here)!) {
      if (distance.has(neighbor)) continue;
      distance.set(neighbor, distance.get(here)! + 1);
      queue.push(neighbor);
    }
  }
  if (!distance.has(from)) return [];

  const path = [from];
  let here = from;
  while (here !== to) {
    const nextDistance = distance.get(here)! - 1;
    let best: string | undefined;
    for (const neighbor of graph.get(here)!) {
      if (distance.get(neighbor) === nextDistance && (best === undefined || neighbor < best)) {
        best = neighbor;
      }
    }
    if (best === undefined) throw new Error('Missing BFS predecessor');
    path.push(best);
    here = best;
  }
  return path;
}
