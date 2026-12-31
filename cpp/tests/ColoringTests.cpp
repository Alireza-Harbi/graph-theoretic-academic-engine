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

void verifyPaths() {
    ConflictGraph graph;
    graph.addEnrollmentGroup({"A", "C", "C"});
    graph.addEnrollmentGroup({"A", "B"});
    graph.addEnrollmentGroup({"B", "Y"});
    graph.addEnrollmentGroup({"Y", "Z"});
    graph.addEnrollmentGroup({"C", "D"});
    graph.addEnrollmentGroup({"D", "Z"});
    graph.addEnrollmentGroup({"X"});

    using Path = std::vector<std::string>;
    require(graph.shortestConflictPath("A", "Z") == Path{"A", "B", "Y", "Z"},
            "A tie should favor the smaller next course");
    require(graph.shortestConflictPath("Z", "A") == Path{"Z", "D", "C", "A"},
            "A reversed query should break ties from the new source");
    require(graph.shortestConflictPath("A", "C") == Path{"A", "C"},
            "Adjacent vertices must give a one-edge path");
    require(graph.shortestConflictPath("X", "X") == Path{"X"},
            "Distance to self must be zero");
    require(graph.shortestConflictPath("X", "Z").empty(),
            "Disconnected endpoints should give an empty path");
    bool rejected = false;
    try {
        static_cast<void>(graph.shortestConflictPath("A", "unknown"));
    } catch (const std::invalid_argument&) {
        rejected = true;
    }
    require(rejected, "Unknown course must be distinguished from an isolated one");
}

void verifyPriorities() {
    // A and B tie initially. After A gets slot 0, B has priority over D.
    // C wins the next tie. D sees two neighbors of the same color.
    ConflictGraph graph;
    graph.addEnrollmentGroup({"A", "B"});
    graph.addEnrollmentGroup({"A", "C"});
    graph.addEnrollmentGroup({"B", "D"});
    graph.addEnrollmentGroup({"C", "D"});
    graph.addEnrollmentGroup({"A", "A"});
    int slots = 0;
    const auto colors = graph.solveDSATUR(slots);
    require(slots == 2 && colors.at("A") == 0 && colors.at("B") == 1 &&
            colors.at("C") == 1 && colors.at("D") == 0,
            "Expected deterministic coloring on a four-cycle");
    require(graph.solveDSATUR(slots) == colors, "Heap state leaked between runs");
}

}  // namespace

int main() {
    try {
        verifyPaths();
        verifyPriorities();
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

    std::cout << "C++ coloring and path tests passed.\n";
    return 0;
}
