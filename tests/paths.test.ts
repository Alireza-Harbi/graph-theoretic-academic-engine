import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { parseCsv } from '../src/engine';
import { buildConflictAdjacency, shortestConflictPath } from '../src/graph/conflicts';

test('a shared enrollment produces one edge even when the course is repeated', () => {
  const graph = buildConflictAdjacency(['A', 'B', 'C'], [['B', 'A', 'A'], ['A', 'B']]);
  assert.deepEqual([...graph.get('A')!], ['B']);
  assert.deepEqual(shortestConflictPath(graph, 'B', 'A'), ['B', 'A']);
  assert.deepEqual(shortestConflictPath(graph, 'A', 'C'), []);
  assert.deepEqual(shortestConflictPath(graph, 'C', 'C'), ['C']);
  assert.throws(() => shortestConflictPath(graph, 'A', 'X'), /Unknown course/);
  assert.throws(() => shortestConflictPath(graph, 'X', 'X'), /Unknown course/);
});

test('equal-length routes use the smallest next code even when discovered last', () => {
  const routes = [['A', 'C'], ['C', 'D'], ['D', 'Z'], ['A', 'B'], ['B', 'Y'], ['Y', 'Z']];
  for (const groups of [routes, [...routes].reverse()]) {
    const graph = buildConflictAdjacency(['A', 'B', 'C', 'D', 'Y', 'Z'], groups);
    assert.deepEqual(shortestConflictPath(graph, 'A', 'Z'), ['A', 'B', 'Y', 'Z']);
    assert.deepEqual(shortestConflictPath(graph, 'Z', 'A'), ['Z', 'D', 'C', 'A']);
    assert.deepEqual(shortestConflictPath(graph, 'C', 'Z'), ['C', 'D', 'Z']);
  }
});

test('the example chain is indirect, with a separate isolated course', () => {
  const rows = parseCsv(readFileSync(new URL('./fixtures/paths.csv', import.meta.url), 'utf8'));
  const groups = new Map<string, string[]>();
  for (const { StudentID, CourseCode } of rows) {
    if (!StudentID) continue;
    if (!groups.has(StudentID)) groups.set(StudentID, []);
    groups.get(StudentID)!.push(CourseCode);
  }
  const graph = buildConflictAdjacency(rows.map(r => r.CourseCode), [...groups.values()]);
  assert.deepEqual(shortestConflictPath(graph, 'CHEM-101', 'ART-101'),
    ['CHEM-101', 'CS-101', 'ART-101']);
  assert.equal(graph.get('CHEM-101')!.has('ART-101'), false);
  assert.deepEqual(shortestConflictPath(graph, 'ART-101', 'MATH-102'), []);
  assert.deepEqual(shortestConflictPath(graph, 'EE-201', 'EE-201'), ['EE-201']);
  assert.equal(graph.get('EE-201')?.size, 0);
});
