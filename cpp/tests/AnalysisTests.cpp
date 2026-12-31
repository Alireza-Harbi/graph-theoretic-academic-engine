#include "AcademicAnalysis.h"

#include <algorithm>
#include <iostream>
#include <sstream>
#include <stdexcept>
#include <string>
#include <vector>

namespace {

void require(bool condition, const std::string& failure) {
    if (!condition) throw std::runtime_error(failure);
}

EngineData read(const std::string& rows) {
    std::istringstream input("StudentID,Name,CourseCode,Grade,ClassTimeSchedule,PrerequisiteEdges\n" + rows);
    return DataLoader::readCsv(input);
}

void checkRoster() {
    const auto data = read("1001,\"Chen, Kai\",CS-101,0,Sat 09:00-10:00,\n"
                           "1002,Ava,EE-101,20,Sat 10:00-11:00,\n"
                           ",,EE-201,,,\n");
    const auto report = academic::analyze(data);
    require(report.enrollments == 2, "An empty course is not an enrollment");
    require(report.coloring.colors.count("EE-201"), "Missing isolated course");
    require(report.meanGpa == 10, "Students with grade zero count toward the mean");
    require(report.rooms == 1, "Adjacent intervals can share a room");
    require(data.student_roster.front().student_name == "Chen, Kai", "CSV quoting");
    const auto empty = academic::analyze(read(""));
    require(empty.rooms == 0 && empty.meanGpa == 0 && empty.coloring.clique.empty(), "Empty catalog");
}

void checkWeeklyIntervals() {
    const auto data = read("1001,Ava,AA,12,Mon 09:00-10:00;Tue 10:00-12:00,\n"
                           "1001,Ava,BB,15,Mon 10:00-11:00;Tue 11:00-13:00,\n"
                           "1001,Ava,CC,16,Tue 11:15-11:45,\n"
                           "1002,Sam,DD,17,Fri 11:15-11:45,\n");
    const auto report = academic::analyze(data);
    require(report.rooms == 3, "Peak occupancy must be per weekday");
    require(report.conflicts.size() == 1, "Incorrect number of affected students");
    require(report.conflicts.at("1001").size() == 3, "All three overlapping pairs should appear");
    for (const auto& item : report.conflicts.at("1001")) {
        require(item.firstTime.substr(0, 3) == "Tue", "Touching intervals were counted");
    }
    require(report.coloring.clique.size() == 3, "All pairs on the same enrollment must conflict");
}

void checkPrerequisites() {
    const auto valid = academic::analyze(read("1001,Ava,AA,9,,\n"
                                               "1001,Ava,BB,15,,AA\n"
                                               "1002,Sam,CC,18,,AA;BB\n"));
    const auto& order = valid.prerequisites.topological_order;
    require(order == std::vector<std::string>{"AA", "BB", "CC"}, "Incorrect prerequisite order");
    require(valid.prerequisites.longest_path == 3, "The longest path counts courses");
    require(valid.violations.size() == 1 && valid.violations[0].missing.size() == 2,
            "Check enrollment presence, not pass/fail");

    const auto unknown = academic::analyze(read("1001,Ava,AA,12,,XX\n"));
    require(unknown.unknownPrerequisites == std::vector<std::string>{"XX"}, "Unlisted prerequisite");
    require(unknown.prerequisites.topological_order.empty(), "Do not display a partial order");

    const auto cyclic = academic::analyze(read(",,AA,,,BB\n,,BB,,,AA\n"));
    require(cyclic.prerequisites.has_cycles && !cyclic.prerequisites.cycle_course.empty(),
            "A cycle must identify an affected course");
    require(cyclic.prerequisites.topological_order.empty(), "Directed cycles have no valid order");
}

void checkInvalidInputs() {
    for (const auto& rows : {"1001,Ava,AA,10,,\n1001,Ava,AA,17,,\n",
                             "1001,Ava,AA,10,Sat 11:00-10:00,\n",
                             "1001,Ava,AA,10,Wed 11:60-12:00,\n",
                             "1001,Ava,AA,10,Sat 10:00-11:00;,\n"}) {
        try {
            static_cast<void>(academic::analyze(read(rows)));
        } catch (const std::invalid_argument&) {
            continue;
        }
        throw std::runtime_error("Accepted malformed records");
    }
}

void checkColoringCertificate() {
    auto graph = academic::examGraph(read("1001,Ava,AA,15,,\n1001,Ava,BB,14,,\n,,CC,,,\n"));
    auto proof = graph.analyzeDSATUR();
    require(proof.clique == std::vector<std::string>{"AA", "BB"}, "Unexpected maximum clique");
    for (int fault = 0; fault < 3; ++fault) {
        auto broken = proof;
        if (fault == 0) broken.clique[1] = "CC";
        if (fault == 1) broken.colors["BB"] = broken.colors["AA"];
        if (fault == 2) broken.colors.erase("CC");
        try {
            graph.verifyColoring(broken);
        } catch (const std::logic_error&) {
            continue;
        }
        throw std::runtime_error("Accepted an invalid coloring certificate");
    }
}

}  // namespace

int main() {
    try {
        checkRoster();
        checkWeeklyIntervals();
        checkPrerequisites();
        checkInvalidInputs();
        checkColoringCertificate();
        std::cout << "C++ analysis tests passed\n";
    } catch (const std::exception& e) {
        std::cerr << e.what() << '\n';
        return 1;
    }
}
