#include "GraphEngine.h"

#include <algorithm>
#include <cstddef>
#include <iostream>
#include <queue>
#include <stdexcept>
#include <utility>

namespace {

struct Priority {
    std::size_t saturation;
    std::size_t uncoloredDegree;
    std::string code;

    bool operator<(const Priority& other) const {
        if (saturation != other.saturation) {
            return saturation < other.saturation;
        }
        if (uncoloredDegree != other.uncoloredDegree) {
            return uncoloredDegree < other.uncoloredDegree;
        }
        return code > other.code;  // Smallest code wins the final tie.
    }
};

struct VertexState {
    std::unordered_set<int> adjacentColors;
    std::size_t uncoloredDegree;
};

}  // namespace

void ConflictGraph::buildFromStudents(
    const std::unordered_map<std::string, GraphStudent>& studentMap) {
    adjList.clear();
    for (const auto& entry : studentMap) {
        std::vector<std::string> courses;
        for (const auto& record : entry.second.getCourses()) {
            courses.push_back(record.courseCode);
        }
        addEnrollmentGroup(courses);
    }
}

void ConflictGraph::addEnrollmentGroup(const std::vector<std::string>& courses) {
    std::unordered_set<std::string> seen;
    for (const auto& code : courses) {
        if (seen.count(code)) continue;
        auto& neighbors = adjList[code];
        for (const auto& other : seen) {
            neighbors.insert(other);
            adjList.at(other).insert(code);
        }
        seen.insert(code);
    }
}

std::vector<std::string> ConflictGraph::shortestConflictPath(
    const std::string& from, const std::string& to) const {
    for (const auto& code : {from, to}) {
        if (!adjList.count(code)) {
            throw std::invalid_argument("Unknown course '" + code + "'");
        }
    }

    // BFS from the target. A distance of d means d shared-enrollment edges.
    std::unordered_map<std::string, std::size_t> distance{{to, 0}};
    std::queue<std::string> frontier;
    frontier.push(to);
    while (!frontier.empty() && !distance.count(from)) {
        const auto here = frontier.front();
        frontier.pop();
        const auto nextDistance = distance.at(here) + 1;
        for (const auto& neighbor : adjList.at(here)) {
            if (distance.emplace(neighbor, nextDistance).second) {
                frontier.push(neighbor);
            }
        }
    }
    if (!distance.count(from)) return {};

    // Descend one level at a time. Break ties independently of hash iteration.
    std::vector<std::string> path{from};
    while (path.back() != to) {
        const auto remaining = distance.at(path.back());
        const std::string* best = nullptr;
        for (const auto& neighbor : adjList.at(path.back())) {
            const auto it = distance.find(neighbor);
            if (it != distance.end() && it->second + 1 == remaining &&
                (!best || neighbor < *best)) {
                best = &neighbor;
            }
        }
        if (!best) throw std::logic_error("Missing BFS predecessor");
        path.push_back(*best);
    }
    return path;
}

void ConflictGraph::printGraph() {
    std::vector<std::string> courses;
    courses.reserve(adjList.size());

    for (const auto& [courseCode, neighbors] : adjList) {
        static_cast<void>(neighbors);
        courses.push_back(courseCode);
    }

    std::sort(courses.begin(), courses.end());

    for (const std::string& courseCode : courses) {
        const std::unordered_set<std::string>& neighborSet =
            adjList.at(courseCode);
        std::vector<std::string> neighbors(
            neighborSet.begin(), neighborSet.end());
        std::sort(neighbors.begin(), neighbors.end());

        std::cout << courseCode << ":";
        for (const std::string& neighbor : neighbors) {
            std::cout << ' ' << neighbor;
        }
        std::cout << '\n';
    }
}

std::unordered_map<std::string, int> ConflictGraph::solveDSATUR(
    int& out_k) {
    std::unordered_map<std::string, int> colors;
    std::unordered_map<std::string, VertexState> pending;
    std::priority_queue<Priority> heap;
    out_k = 0;
    for (const auto& [code, neighbors] : adjList) {
        pending.emplace(code, VertexState{{}, neighbors.size()});
        heap.push({0, neighbors.size(), code});
    }

    while (!pending.empty()) {
        const auto top = heap.top();
        heap.pop();
        const auto selected = pending.find(top.code);
        // Each update decreases this degree, so it also identifies stale entries.
        if (selected == pending.end() ||
            selected->second.uncoloredDegree != top.uncoloredDegree) {
            continue;
        }

        int color = 0;
        while (selected->second.adjacentColors.count(color)) ++color;
        colors.emplace(top.code, color);
        out_k = std::max(out_k, color + 1);
        pending.erase(selected);

        for (const auto& neighbor : adjList.at(top.code)) {
            const auto it = pending.find(neighbor);
            if (it == pending.end()) continue;
            auto& state = it->second;
            state.adjacentColors.insert(color);
            --state.uncoloredDegree;
            heap.push({state.adjacentColors.size(), state.uncoloredDegree, neighbor});
        }
    }

    return colors;
}

int ConflictGraph::findMaximumClique() const {
    largestClique.clear();

    std::unordered_set<std::string> currentClique;
    std::unordered_set<std::string> candidates;
    std::unordered_set<std::string> excluded;

    candidates.reserve(adjList.size());
    for (const auto& [vertex, neighbors] : adjList) {
        static_cast<void>(neighbors);
        candidates.insert(vertex);
    }

    bronKerbosch(currentClique, std::move(candidates),
                 std::move(excluded));
    return static_cast<int>(largestClique.size());
}

ColoringResult ConflictGraph::analyzeDSATUR() {
    ColoringResult result;
    result.algorithm = "DSATUR";
    result.colors = solveDSATUR(result.upperBound);
    result.lowerBound = findMaximumClique();
    result.isOptimal = result.lowerBound == result.upperBound;
    result.clique = largestClique;
    verifyColoring(result);
    return result;
}

void ConflictGraph::verifyColoring(const ColoringResult& result) const {
    if (result.colors.size() != adjList.size() ||
        result.lowerBound != static_cast<int>(result.clique.size()) ||
        result.lowerBound > result.upperBound) {
        throw std::logic_error("Inconsistent coloring bounds");
    }
    std::unordered_set<int> used;
    for (const auto& [course, neighbors] : adjList) {
        const int color = result.colors.at(course);
        if (color < 0 || color >= result.upperBound) {
            throw std::logic_error("Invalid exam slot");
        }
        used.insert(color);
        for (const auto& neighbor : neighbors) {
            if (result.colors.at(neighbor) == color) {
                throw std::logic_error("Shared enrollment in one exam slot");
            }
        }
    }
    if (static_cast<int>(used.size()) != result.upperBound) {
        throw std::logic_error("Incorrect slot count");
    }
    for (std::size_t i = 0; i < result.clique.size(); ++i) {
        for (std::size_t j = 0; j < i; ++j) {
            if (!adjList.at(result.clique[i]).count(result.clique[j])) {
                throw std::logic_error("Invalid clique witness");
            }
        }
    }
}

void ConflictGraph::bronKerbosch(
    std::unordered_set<std::string>& currentClique,
    std::unordered_set<std::string> candidates,
    std::unordered_set<std::string> excluded) const {
    if (candidates.empty() && excluded.empty()) {
        if (currentClique.size() > largestClique.size()) {
            largestClique.assign(currentClique.begin(), currentClique.end());
            std::sort(largestClique.begin(), largestClique.end());
        }
        return;
    }

    if (currentClique.size() + candidates.size() <=
        largestClique.size()) {
        return;
    }

    const std::string* pivot = nullptr;
    std::size_t pivotDegree = 0;

    const auto considerPivot =
        [this, &pivot, &pivotDegree](const std::string& vertex) {
            const std::size_t degree = adjList.at(vertex).size();
            if (pivot == nullptr ||
                degree > pivotDegree ||
                (degree == pivotDegree && vertex < *pivot)) {
                pivot = &vertex;
                pivotDegree = degree;
            }
        };

    for (const std::string& vertex : candidates) {
        considerPivot(vertex);
    }
    for (const std::string& vertex : excluded) {
        considerPivot(vertex);
    }

    std::vector<std::string> branchVertices;
    branchVertices.reserve(candidates.size());

    for (const std::string& vertex : candidates) {
        if (pivot == nullptr ||
            adjList.at(*pivot).find(vertex) ==
                adjList.at(*pivot).end()) {
            branchVertices.push_back(vertex);
        }
    }

    std::sort(branchVertices.begin(), branchVertices.end());

    for (const std::string& vertex : branchVertices) {
        if (candidates.find(vertex) == candidates.end()) {
            continue;
        }

        currentClique.insert(vertex);

        std::unordered_set<std::string> nextCandidates;
        std::unordered_set<std::string> nextExcluded;
        const std::unordered_set<std::string>& neighbors =
            adjList.at(vertex);

        nextCandidates.reserve(
            std::min(candidates.size(), neighbors.size()));
        for (const std::string& candidate : candidates) {
            if (neighbors.find(candidate) != neighbors.end()) {
                nextCandidates.insert(candidate);
            }
        }

        nextExcluded.reserve(
            std::min(excluded.size(), neighbors.size()));
        for (const std::string& excludedVertex : excluded) {
            if (neighbors.find(excludedVertex) != neighbors.end()) {
                nextExcluded.insert(excludedVertex);
            }
        }

        bronKerbosch(
            currentClique,
            std::move(nextCandidates),
            std::move(nextExcluded));

        currentClique.erase(vertex);
        candidates.erase(vertex);
        excluded.insert(vertex);
    }
}

void ConflictGraph::printChromaticBounds() {
    const ColoringResult result = analyzeDSATUR();

    if (result.isOptimal) {
        std::cout
            << "Optimality mathematically proven: Exact chromatic "
               "number is "
            << result.upperBound << ". Exactly "
            << result.upperBound
            << " exam slots needed.\n";
    } else {
        std::cout
            << "The chromatic number is bounded between "
            << result.lowerBound << " and "
            << result.upperBound << "; the current coloring uses "
            << result.upperBound << " exam slots.\n";
    }
}
