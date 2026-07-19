#ifndef GAME_PREREQUISITE_ENGINE_H
#define GAME_PREREQUISITE_ENGINE_H

#include <map>
#include <set>
#include <string>
#include <vector>

#include "Entities.h"
#include "GraphEngine.h"

struct PrerequisiteDAGAnalysis {
    std::vector<std::string> vertices;
    std::vector<GraphEdge> edges;
    std::vector<std::string> topological_order;
    int longest_path = 0;
    bool has_cycles = false;
    std::string cycle_course;
    std::string alert_message;
};

class PrerequisiteDAG final {
public:
    void buildFromCourses(const std::vector<Course>& courses);

    [[nodiscard]] PrerequisiteDAGAnalysis analyze() const;

private:
    [[nodiscard]] std::string findCycleCourse() const;
    [[nodiscard]] bool findCycleCourseDepthFirst(
        const std::string& courseId,
        std::map<std::string, int>& states,
        std::string& cycleCourse) const;

    std::map<std::string, std::set<std::string>> adjacencyList;
};

#endif
