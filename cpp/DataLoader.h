#ifndef GAME_DATA_LOADER_H
#define GAME_DATA_LOADER_H

#include <istream>
#include <string>
#include <vector>

#include "Entities.h"
#include "GraphEngine.h"
#include "PrerequisiteEngine.h"

struct Alert {
    std::string type;
    std::string severity;
    std::string message;
};

struct EngineData {
    std::vector<Course> course_roster;
    std::vector<Student> student_roster;
    std::vector<Alert> alerts;
    ConflictGraphAnalysis conflict_graph;
    PrerequisiteDAGAnalysis prerequisite_graph;
    int minimum_rooms_needed = 0;
};

class DataLoader final {
public:
    [[nodiscard]] static EngineData readCsv(std::istream& input, bool strict = true);
    [[nodiscard]] static EngineData loadCsv(const std::string& filepath,
                                            bool strict = false);
};

#endif
