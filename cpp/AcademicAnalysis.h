#pragma once

#include "DataLoader.h"
#include "RoomCounter.h"

#include <map>
#include <string>
#include <vector>

namespace academic {

struct Overlap {
    std::string first, second;
    std::string firstTime, secondTime;
};

struct MissingCourses {
    std::string studentId, course;
    std::vector<std::string> missing;
};

struct Report {
    ColoringResult coloring;
    std::map<std::string, std::vector<Overlap>> conflicts;
    std::vector<MissingCourses> violations;
    PrerequisiteDAGAnalysis prerequisites;
    std::vector<std::string> unknownPrerequisites;
    std::map<std::string, std::vector<Meeting>> meetings;
    int rooms = 0;
    std::size_t enrollments = 0;
    double meanGpa = 0;
};

ConflictGraph examGraph(const EngineData& data);
Report analyze(const EngineData& data);
std::string stateJson(const EngineData& data, const Report& report);

}  // namespace academic
