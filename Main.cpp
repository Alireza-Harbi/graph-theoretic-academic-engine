#include "DataLoader.h"
#include "GraphEngine.h"

#include <exception>
#include <iostream>
#include <map>
#include <string>
#include <vector>

namespace {

void reportPath(const std::vector<std::string>& path) {
    if (path.empty()) {
        std::cout << "No conflict path. The courses are in separate components.\n";
        return;
    }
    const auto edges = path.size() - 1;
    std::cout << "Path (" << edges << (edges == 1 ? " edge)" : " edges)");
    for (std::size_t i = 0; i < path.size(); ++i) {
        std::cout << (i == 0 ? "  " : " -> ") << path[i];
    }
    std::cout << '\n';
    if (path.size() == 1) std::cout << "Same course.\n";
    if (path.size() == 2) std::cout << "Direct conflict. Use different slots.\n";
    if (path.size() > 2) std::cout << "Indirect chain. The endpoints share no students.\n";
}

}  // namespace

int main(int argc, char* argv[]) {
    if (argc != 1 && argc != 2 && argc != 4) {
        std::cerr << "Usage: academic [data.csv [FROM TO]]\n";
        return 2;
    }

    try {
        const auto data = DataLoader::loadCsv(argc == 1 ? "data.csv" : argv[1],
                                              /*strict=*/true);
        ConflictGraph graph;
        for (const auto& student : data.student_roster) {
            graph.addEnrollmentGroup(student.enrolled_courses);
        }

        for (const auto& course : data.course_roster) {
            if (course.enrolled_students.empty()) graph.addEnrollmentGroup({course.course_id});
        }

        if (argc == 4) {
            // A path query does not need the potentially exponential clique search.
            reportPath(graph.shortestConflictPath(argv[2], argv[3]));
            return 0;
        }

        const auto result = graph.analyzeDSATUR();
        std::cout << data.student_roster.size() << " students, "
                  << data.course_roster.size() << " courses\n"
                  << "Clique lower bound " << result.lowerBound
                  << " | DSATUR slots " << result.upperBound
                  << (result.isOptimal ? " (optimal)\n" : " (upper bound)\n");

        std::map<int, std::vector<std::string>> slots;
        for (const auto& course : data.course_roster) {
            slots[result.colors.at(course.course_id)].push_back(course.course_id);
        }
        for (const auto& [number, courses] : slots) {
            std::cout << "Slot " << number + 1;
            for (const auto& code : courses) std::cout << "  " << code;
            std::cout << '\n';
        }
    } catch (const std::exception& error) {
        std::cerr << error.what() << '\n';
        return 1;
    }
}
