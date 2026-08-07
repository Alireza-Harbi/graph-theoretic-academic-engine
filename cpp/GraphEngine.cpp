#include "GraphEngine.h"

#include <algorithm>
#include <cstddef>
#include <fstream>
#include <iostream>
#include <sstream>
#include <stdexcept>
#include <utility>

namespace {

[[nodiscard]] std::string escapeJsonString(
    const std::string& value) {
    std::string escaped;
    escaped.reserve(value.size());

    for (const unsigned char character : value) {
        switch (character) {
            case '"':
                escaped += "\\\"";
                break;
            case '\\':
                escaped += "\\\\";
                break;
            case '\b':
                escaped += "\\b";
                break;
            case '\f':
                escaped += "\\f";
                break;
            case '\n':
                escaped += "\\n";
                break;
            case '\r':
                escaped += "\\r";
                break;
            case '\t':
                escaped += "\\t";
                break;
            case '<':
                escaped += "\\u003C";
                break;
            case '>':
                escaped += "\\u003E";
                break;
            case '&':
                escaped += "\\u0026";
                break;
            case '\'':
                escaped += "\\u0027";
                break;
            default:
                if (character < 0x20U) {
                    static constexpr char hexDigits[] =
                        "0123456789ABCDEF";
                    escaped += "\\u00";
                    escaped += hexDigits[(character >> 4U) & 0x0FU];
                    escaped += hexDigits[character & 0x0FU];
                } else {
                    escaped += static_cast<char>(character);
                }
                break;
        }
    }

    return escaped;
}

}  // namespace

void ConflictGraph::buildFromStudents(
    const std::unordered_map<std::string, GraphStudent>& studentMap) {
    adjList.clear();

    for (const auto& [studentId, student] : studentMap) {
        static_cast<void>(studentId);

        const std::vector<CourseRecord>& enrollments =
            student.getCourses();

        std::unordered_set<std::string> seenCourses;
        seenCourses.reserve(enrollments.size());

        std::vector<std::string> courseCodes;
        courseCodes.reserve(enrollments.size());

        for (const CourseRecord& enrollment : enrollments) {
            const auto [courseIterator, wasInserted] =
                seenCourses.insert(enrollment.courseCode);
            static_cast<void>(courseIterator);

            if (wasInserted) {
                courseCodes.push_back(enrollment.courseCode);
                adjList.try_emplace(enrollment.courseCode);
            }
        }

        for (std::size_t leftIndex = 0;
             leftIndex < courseCodes.size();
             ++leftIndex) {
            for (std::size_t rightIndex = leftIndex + 1;
                 rightIndex < courseCodes.size();
                 ++rightIndex) {
                const std::string& leftCourse =
                    courseCodes[leftIndex];
                const std::string& rightCourse =
                    courseCodes[rightIndex];

                adjList[leftCourse].insert(rightCourse);
                adjList[rightCourse].insert(leftCourse);
            }
        }
    }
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
    colors.reserve(adjList.size());
    out_k = 0;

    while (colors.size() < adjList.size()) {
        const std::string* selectedVertex = nullptr;
        std::size_t selectedSaturation = 0;
        std::size_t selectedUncoloredDegree = 0;

        for (const auto& [vertex, neighbors] : adjList) {
            if (colors.find(vertex) != colors.end()) {
                continue;
            }

            std::unordered_set<int> neighboringColors;
            std::size_t uncoloredDegree = 0;

            for (const std::string& neighbor : neighbors) {
                const auto colorIterator = colors.find(neighbor);
                if (colorIterator == colors.end()) {
                    ++uncoloredDegree;
                } else {
                    neighboringColors.insert(colorIterator->second);
                }
            }

            const std::size_t saturation = neighboringColors.size();

            const bool isBetterChoice =
                selectedVertex == nullptr ||
                saturation > selectedSaturation ||
                (saturation == selectedSaturation &&
                 uncoloredDegree > selectedUncoloredDegree) ||
                (saturation == selectedSaturation &&
                 uncoloredDegree == selectedUncoloredDegree &&
                 vertex < *selectedVertex);

            if (isBetterChoice) {
                selectedVertex = &vertex;
                selectedSaturation = saturation;
                selectedUncoloredDegree = uncoloredDegree;
            }
        }

        if (selectedVertex == nullptr) {
            break;
        }

        std::unordered_set<int> unavailableColors;
        for (const std::string& neighbor :
             adjList.at(*selectedVertex)) {
            const auto colorIterator = colors.find(neighbor);
            if (colorIterator != colors.end()) {
                unavailableColors.insert(colorIterator->second);
            }
        }

        int assignedColor = 0;
        while (unavailableColors.find(assignedColor) !=
               unavailableColors.end()) {
            ++assignedColor;
        }

        colors.emplace(*selectedVertex, assignedColor);
        out_k = std::max(out_k, assignedColor + 1);
    }

    return colors;
}

int ConflictGraph::findMaximumClique() const {
    maximumCliqueSize = 0;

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
    return maximumCliqueSize;
}

ColoringResult ConflictGraph::analyzeDSATUR() {
    ColoringResult result;
    result.algorithm = "DSATUR";
    result.colors = solveDSATUR(result.upperBound);
    result.lowerBound = findMaximumClique();
    result.isOptimal = result.lowerBound == result.upperBound;
    return result;
}

void ConflictGraph::bronKerbosch(
    std::unordered_set<std::string>& currentClique,
    std::unordered_set<std::string> candidates,
    std::unordered_set<std::string> excluded) const {
    if (candidates.empty() && excluded.empty()) {
        maximumCliqueSize = std::max(
            maximumCliqueSize,
            static_cast<int>(currentClique.size()));
        return;
    }

    if (currentClique.size() + candidates.size() <=
        static_cast<std::size_t>(maximumCliqueSize)) {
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
