#include "GraphEngine.h"

#include <array>
#include <iostream>
#include <stdexcept>
#include <string>
#include <unordered_map>

int main() {
    const std::array<std::string, 6> codes{"AA", "BB", "CC", "DD", "EE", "FF"};
    constexpr unsigned edgeCount = 6 * 5 / 2;
    for (unsigned mask = 0; mask < (1u << edgeCount); ++mask) {
        // A one-course enrollment preserves each vertex, even when it is isolated.
        std::unordered_map<std::string, GraphStudent> students;
        unsigned bit = 0;
        for (size_t i = 0; i < codes.size(); ++i) {
            students.emplace(codes[i], GraphStudent(codes[i], "", {{codes[i], 15}}));
            for (size_t j = 0; j < i; ++j) {
                if (mask & (1u << bit)) {
                    const auto id = std::to_string(bit);
                    students.emplace(id, GraphStudent(id, "", {{codes[i], 12}, {codes[j], 14}}));
                }
                ++bit;
            }
        }

        ConflictGraph graph;
        graph.buildFromStudents(students);
        int slots = 0;
        const auto colors = graph.solveDSATUR(slots);
        bit = 0;
        for (size_t i = 0; i < codes.size(); ++i) {
            for (size_t j = 0; j < i; ++j) {
                if ((mask & (1u << bit)) && colors.at(codes[i]) == colors.at(codes[j])) {
                    throw std::logic_error("Invalid coloring for graph " + std::to_string(mask));
                }
                ++bit;
            }
        }
        std::cout << slots;
        for (const auto& code : codes) std::cout << colors.at(code);
        std::cout << '\n';
    }
}
