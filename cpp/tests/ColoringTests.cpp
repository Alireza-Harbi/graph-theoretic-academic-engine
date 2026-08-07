#include "GraphEngine.h"

#include <iostream>
#include <stdexcept>
#include <string>
#include <unordered_map>
#include <unordered_set>
#include <utility>
#include <vector>

namespace {

using Edge = std::pair<std::string, std::string>;

void require(bool condition, const std::string& message) {
    if (!condition) {
        throw std::runtime_error(message);
    }
}

ConflictGraph makeGraph(const std::vector<std::string>& vertices,
                        const std::vector<Edge>& edges) {
    std::unordered_map<std::string, GraphStudent> students;
    std::unordered_set<std::string> incidentVertices;

    for (std::size_t index = 0; index < edges.size(); ++index) {
        const auto& [left, right] = edges[index];
        const std::string studentId = "edge-" + std::to_string(index);
        incidentVertices.insert(left);
        incidentVertices.insert(right);
        students.emplace(
            studentId,
            GraphStudent(studentId, studentId,
                         {{left, 15.0}, {right, 15.0}}));
    }

    for (std::size_t index = 0; index < vertices.size(); ++index) {
        const std::string& vertex = vertices[index];
        if (incidentVertices.find(vertex) != incidentVertices.end()) {
            continue;
        }
        const std::string studentId =
            "isolated-" + std::to_string(index);
        students.emplace(
            studentId,
            GraphStudent(studentId, studentId, {{vertex, 15.0}}));
    }

    ConflictGraph graph;
    graph.buildFromStudents(students);
    return graph;
}

std::vector<Edge> completeGraphEdges(
    const std::vector<std::string>& vertices) {
    std::vector<Edge> edges;
    for (std::size_t left = 0; left < vertices.size(); ++left) {
        for (std::size_t right = left + 1;
             right < vertices.size(); ++right) {
            edges.emplace_back(vertices[left], vertices[right]);
        }
    }
    return edges;
}

std::vector<Edge> completeBipartiteEdges(
    const std::vector<std::string>& left,
    const std::vector<std::string>& right) {
    std::vector<Edge> edges;
    for (const std::string& leftVertex : left) {
        for (const std::string& rightVertex : right) {
            edges.emplace_back(leftVertex, rightVertex);
        }
    }
    return edges;
}

void verifyCase(const std::string& name,
                const std::vector<std::string>& vertices,
                const std::vector<Edge>& edges,
                int expectedLowerBound,
                int expectedUpperBound,
                bool expectedOptimality) {
    ConflictGraph graph = makeGraph(vertices, edges);
    const ColoringResult result = graph.analyzeDSATUR();

    require(result.algorithm == "DSATUR",
            name + ": unexpected algorithm label");
    require(result.lowerBound == expectedLowerBound,
            name + ": incorrect clique lower bound");
    require(result.upperBound == expectedUpperBound,
            name + ": incorrect coloring upper bound");
    require(result.isOptimal == expectedOptimality,
            name + ": incorrect optimality status");
    require(result.colors.size() == vertices.size(),
            name + ": not every vertex was colored");

    for (const Edge& edge : edges) {
        require(result.colors.at(edge.first) !=
                    result.colors.at(edge.second),
                name + ": adjacent vertices share a color");
    }
}

}  // namespace

int main() {
    try {
        verifyCase("empty graph", {}, {}, 0, 0, true);
        verifyCase("conflicting pair", {"A1", "B1"},
                   {{"A1", "B1"}}, 2, 2, true);

        const std::vector<std::string> completeVertices = {
            "A1", "B1", "C1", "D1"};
        verifyCase("K4", completeVertices,
                   completeGraphEdges(completeVertices), 4, 4, true);

        const std::vector<std::string> bipartiteLeft = {
            "L1", "L2", "L3"};
        const std::vector<std::string> bipartiteRight = {
            "R1", "R2", "R3", "R4"};
        std::vector<std::string> bipartiteVertices = bipartiteLeft;
        bipartiteVertices.insert(bipartiteVertices.end(),
                                 bipartiteRight.begin(),
                                 bipartiteRight.end());
        verifyCase("K3,4", bipartiteVertices,
                   completeBipartiteEdges(bipartiteLeft,
                                          bipartiteRight),
                   2, 2, true);

        verifyCase("edgeless graph", {"A1", "B1", "C1"}, {},
                   1, 1, true);
        verifyCase("C5", {"A1", "B1", "C1", "D1", "E1"},
                   {{"A1", "B1"}, {"B1", "C1"},
                    {"C1", "D1"}, {"D1", "E1"},
                    {"E1", "A1"}},
                   2, 3, false);
    } catch (const std::exception& exception) {
        std::cerr << "Coloring test failure: " << exception.what()
                  << '\n';
        return 1;
    }

    std::cout << "All coloring-bound tests passed.\n";
    return 0;
}
