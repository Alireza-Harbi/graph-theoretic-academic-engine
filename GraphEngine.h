#ifndef GAME_GRAPH_ENGINE_H
#define GAME_GRAPH_ENGINE_H

#include <string>
#include <unordered_map>
#include <unordered_set>
#include <utility>
#include <vector>

struct CourseRecord {
    std::string courseCode;
    double grade;
};

class GraphStudent {
private:
    std::string id;
    std::string name;
    std::vector<CourseRecord> courses;
    double gpa;
    bool isProbation;

public:
    GraphStudent(std::string studentId,
                 std::string studentName,
                 std::vector<CourseRecord> studentCourses)
        : id(std::move(studentId)),
          name(std::move(studentName)),
          courses(std::move(studentCourses)),
          gpa(0.0),
          isProbation(false) {}

    [[nodiscard]] const std::string& getId() const noexcept {
        return id;
    }

    [[nodiscard]] const std::string& getName() const noexcept {
        return name;
    }

    [[nodiscard]] const std::vector<CourseRecord>& getCourses()
        const noexcept {
        return courses;
    }

    [[nodiscard]] double getGpa() const noexcept {
        return gpa;
    }

    [[nodiscard]] bool getIsProbation() const noexcept {
        return isProbation;
    }

    void calculateMetrics() noexcept {
        double totalGrade = 0.0;
        for (const CourseRecord& course : courses) {
            totalGrade += course.grade;
        }

        gpa = courses.empty()
                  ? 0.0
                  : totalGrade /
                        static_cast<double>(courses.size());
        isProbation = gpa < 12.0;
    }
};

struct GraphEdge {
    std::string source;
    std::string target;
};

struct ColoringResult {
    std::unordered_map<std::string, int> colors;
    std::string algorithm;
    int lowerBound = 0;
    int upperBound = 0;
    bool isOptimal = false;
};

struct ConflictGraphAnalysis {
    std::vector<std::string> vertices;
    std::vector<GraphEdge> edges;
    ColoringResult coloring_result;
    std::string proof;
};

class ConflictGraph {
public:
    void buildFromStudents(
        const std::unordered_map<std::string, GraphStudent>& studentMap);

    // One student's distinct courses form a clique. Singletons still add a vertex.
    void addEnrollmentGroup(const std::vector<std::string>& courses);

    // A disconnected pair has an empty path. Unknown course codes are errors.
    [[nodiscard]] std::vector<std::string> shortestConflictPath(
        const std::string& from, const std::string& to) const;

    void printGraph();

    std::unordered_map<std::string, int> solveDSATUR(int& out_k);

    [[nodiscard]] ColoringResult analyzeDSATUR();

    int findMaximumClique() const;

    void printChromaticBounds();

    void exportJSON(const std::unordered_map<std::string, GraphStudent>& studentMap, const std::unordered_map<std::string, int>& colors) const;

private:
    void bronKerbosch(
        std::unordered_set<std::string>& currentClique,
        std::unordered_set<std::string> candidates,
        std::unordered_set<std::string> excluded) const;

    std::unordered_map<
        std::string,
        std::unordered_set<std::string>>
        adjList;

    mutable int maximumCliqueSize = 0;
};

#endif
