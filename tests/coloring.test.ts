import assert from 'node:assert/strict';
import test from 'node:test';

import { compileState } from '../src/engine';
import { Enrollment } from '../src/types';

type Edge = readonly [string, string];

function makeGraphRows(vertices: string[], edges: Edge[]): Enrollment[] {
  const rows: Enrollment[] = [];
  const incidentVertices = new Set<string>();

  edges.forEach(([left, right], edgeIndex) => {
    const studentId = String(1000000 + edgeIndex);
    incidentVertices.add(left);
    incidentVertices.add(right);

    for (const courseCode of [left, right]) {
      rows.push({
        StudentID: studentId,
        Name: `Edge ${edgeIndex}`,
        CourseCode: courseCode,
        Grade: '15',
        ClassTimeSchedule: '',
        PrerequisiteEdges: '',
      });
    }
  });

  vertices.forEach((courseCode, vertexIndex) => {
    if (incidentVertices.has(courseCode)) return;
    rows.push({
      StudentID: String(2000000 + vertexIndex),
      Name: `Isolated ${vertexIndex}`,
      CourseCode: courseCode,
      Grade: '15',
      ClassTimeSchedule: '',
      PrerequisiteEdges: '',
    });
  });

  return rows;
}

function completeGraphEdges(vertices: string[]): Edge[] {
  const edges: Edge[] = [];
  for (let left = 0; left < vertices.length; left += 1) {
    for (let right = left + 1; right < vertices.length; right += 1) {
      edges.push([vertices[left], vertices[right]]);
    }
  }
  return edges;
}

function completeBipartiteEdges(left: string[], right: string[]): Edge[] {
  return left.flatMap((leftVertex) =>
    right.map((rightVertex) => [leftVertex, rightVertex] as const),
  );
}

function assertValidColoring(
  vertices: string[],
  edges: Edge[],
  colors: Record<string, number>,
): void {
  assert.equal(Object.keys(colors).length, vertices.length);
  vertices.forEach((vertex) => assert.ok(Number.isInteger(colors[vertex])));
  edges.forEach(([left, right]) => {
    assert.notEqual(colors[left], colors[right], `${left} and ${right} must have different colors`);
  });
}

const cases = [
  {
    name: 'one conflicting pair',
    vertices: ['A1', 'B1'],
    edges: [['A1', 'B1']] as Edge[],
    lowerBound: 2,
    upperBound: 2,
    isOptimal: true,
  },
  {
    name: 'complete graph K4',
    vertices: ['A1', 'B1', 'C1', 'D1'],
    edges: completeGraphEdges(['A1', 'B1', 'C1', 'D1']),
    lowerBound: 4,
    upperBound: 4,
    isOptimal: true,
  },
  {
    name: 'complete bipartite graph K3,4',
    vertices: ['L1', 'L2', 'L3', 'R1', 'R2', 'R3', 'R4'],
    edges: completeBipartiteEdges(['L1', 'L2', 'L3'], ['R1', 'R2', 'R3', 'R4']),
    lowerBound: 2,
    upperBound: 2,
    isOptimal: true,
  },
  {
    name: 'nonempty edgeless graph',
    vertices: ['A1', 'B1', 'C1'],
    edges: [] as Edge[],
    lowerBound: 1,
    upperBound: 1,
    isOptimal: true,
  },
  {
    name: 'odd cycle C5 with unequal bounds',
    vertices: ['A1', 'B1', 'C1', 'D1', 'E1'],
    edges: [
      ['A1', 'B1'],
      ['B1', 'C1'],
      ['C1', 'D1'],
      ['D1', 'E1'],
      ['E1', 'A1'],
    ] as Edge[],
    lowerBound: 2,
    upperBound: 3,
    isOptimal: false,
  },
];

for (const graphCase of cases) {
  test(`coloring bounds: ${graphCase.name}`, async () => {
    const state = await compileState(makeGraphRows(graphCase.vertices, graphCase.edges));
    const analysis = state.coloringAnalysis;

    assert.equal(analysis.algorithm, 'DSATUR-C++');
    assert.equal(analysis.lowerBound, graphCase.lowerBound);
    assert.equal(analysis.upperBound, graphCase.upperBound);
    assert.equal(analysis.isOptimal, graphCase.isOptimal);
    assert.equal(state.examSchedule.length, graphCase.upperBound);
    assertValidColoring(graphCase.vertices, graphCase.edges, analysis.colors);
  });
}

test('empty conflict graph has matching zero bounds', async () => {
  const analysis = (await compileState([])).coloringAnalysis;
  assert.deepEqual(analysis, {
    colors: {},
    clique: [],
    algorithm: 'DSATUR-C++',
    lowerBound: 0,
    upperBound: 0,
    isOptimal: true,
  });
});
