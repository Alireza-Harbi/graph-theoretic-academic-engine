#include "PrerequisiteEngine.h"

#include <algorithm>
#include <functional>
#include <queue>
#include <stdexcept>
#include <utility>

void PrerequisiteDAG::buildFromCourses(
    const std::vector<Course>& courses) {
    adjacencyList.clear();

    for (const Course& course : courses) {
        if (course.course_id.empty()) {
            throw std::invalid_argument(
                "Prerequisite DAG requires every course to have an ID");
        }

        const auto [iterator, inserted] =
            adjacencyList.try_emplace(course.course_id);
        static_cast<void>(iterator);
        if (!inserted) {
            throw std::invalid_argument(
                "Duplicate course ID '" + course.course_id +
                "' cannot form a deterministic prerequisite DAG");
        }
    }

    for (const Course& course : courses) {
        for (const std::string& prerequisite :
             course.prerequisite_edges) {
            if (adjacencyList.find(prerequisite) ==
                adjacencyList.end()) {
                throw std::invalid_argument(
                    "Course '" + course.course_id +
                    "' references unknown prerequisite '" +
                    prerequisite + "'");
            }

            adjacencyList.at(prerequisite).insert(course.course_id);
        }
    }
}

PrerequisiteDAGAnalysis PrerequisiteDAG::analyze() const {
    PrerequisiteDAGAnalysis analysis;
    std::map<std::string, int> indegrees;
    std::map<std::string, int> pathLengths;

    for (const auto& [courseId, dependents] : adjacencyList) {
        analysis.vertices.push_back(courseId);
        indegrees.emplace(courseId, 0);
        pathLengths.emplace(courseId, 1);

        for (const std::string& dependent : dependents) {
            analysis.edges.push_back({courseId, dependent});
        }
    }

    for (const GraphEdge& edge : analysis.edges) {
        ++indegrees.at(edge.target);
    }

    std::priority_queue<
        std::string,
        std::vector<std::string>,
        std::greater<std::string>>
        readyCourses;
    for (const auto& [courseId, indegree] : indegrees) {
        if (indegree == 0) {
            readyCourses.push(courseId);
        }
    }

    while (!readyCourses.empty()) {
        const std::string courseId = readyCourses.top();
        readyCourses.pop();
        analysis.topological_order.push_back(courseId);
        analysis.longest_path = std::max(
            analysis.longest_path,
            pathLengths.at(courseId));

        for (const std::string& dependent :
             adjacencyList.at(courseId)) {
            pathLengths.at(dependent) = std::max(
                pathLengths.at(dependent),
                pathLengths.at(courseId) + 1);

            int& indegree = indegrees.at(dependent);
            --indegree;
            if (indegree == 0) {
                readyCourses.push(dependent);
            }
        }
    }

    analysis.has_cycles =
        analysis.topological_order.size() != adjacencyList.size();
    if (analysis.has_cycles) {
        analysis.topological_order.clear();
        analysis.longest_path = 0;
        analysis.cycle_course = findCycleCourse();
        analysis.alert_message =
            "Invalid Curriculum: Prerequisite loop detected involving [" +
            analysis.cycle_course + "].";
    }

    return analysis;
}

std::string PrerequisiteDAG::findCycleCourse() const {
    std::map<std::string, int> states;
    for (const auto& [courseId, dependents] : adjacencyList) {
        static_cast<void>(dependents);
        states.emplace(courseId, 0);
    }

    std::string cycleCourse;
    for (const auto& [courseId, dependents] : adjacencyList) {
        static_cast<void>(dependents);
        if (states.at(courseId) == 0 &&
            findCycleCourseDepthFirst(
                courseId,
                states,
                cycleCourse)) {
            return cycleCourse;
        }
    }

    throw std::logic_error(
        "Cycle detected by Kahn's algorithm but not by DFS");
}

bool PrerequisiteDAG::findCycleCourseDepthFirst(
    const std::string& courseId,
    std::map<std::string, int>& states,
    std::string& cycleCourse) const {
    states.at(courseId) = 1;

    for (const std::string& dependent :
         adjacencyList.at(courseId)) {
        if (states.at(dependent) == 1) {
            cycleCourse = dependent;
            return true;
        }

        if (states.at(dependent) == 0 &&
            findCycleCourseDepthFirst(
                dependent,
                states,
                cycleCourse)) {
            return true;
        }
    }

    states.at(courseId) = 2;
    return false;
}
