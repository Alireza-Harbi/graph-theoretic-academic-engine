#include <algorithm>
#include <cstddef>
#include <exception>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <regex>
#include <stdexcept>
#include <string>
#include <unordered_map>
#include <utility>
#include <vector>

#include "GraphEngine.h"

namespace {

using RawStudentData =
    std::pair<std::string, std::vector<CourseRecord>>;
using RawStudentMap =
    std::unordered_map<std::string, RawStudentData>;

[[nodiscard]] bool matchesStrictPattern(const std::string& value,
                                        const std::regex& pattern) {
    return std::regex_match(value, pattern);
}

[[nodiscard]] bool isValidStudentId(const std::string& studentId) {
    static const std::regex studentIdPattern(R"(^\d{7}$)");
    return matchesStrictPattern(studentId, studentIdPattern);
}

[[nodiscard]] bool isValidCourseCode(const std::string& courseCode) {
    static const std::regex courseCodePattern(
        R"(^[A-Z]{2,4}-\d{3}$)");
    return matchesStrictPattern(courseCode, courseCodePattern);
}

[[nodiscard]] bool tryParseGrade(const std::string& rawGrade,
                                 double& parsedGrade) {
    static const std::regex gradePattern(
        R"(^(20(\.0+)?|([0-9]|1[0-9])(\.[0-9]+)?)$)");

    if (!matchesStrictPattern(rawGrade, gradePattern)) {
        return false;
    }

    try {
        std::size_t parsedCharacters = 0;
        parsedGrade = std::stod(rawGrade, &parsedCharacters);

        return parsedCharacters == rawGrade.size() &&
               parsedGrade >= 0.0 &&
               parsedGrade <= 20.0;
    } catch (const std::invalid_argument&) {
        return false;
    } catch (const std::out_of_range&) {
        return false;
    }
}

[[nodiscard]] std::vector<std::string> splitCsvRow(
    const std::string& line) {
    std::vector<std::string> fields;
    std::size_t fieldStart = 0;

    while (true) {
        const std::size_t commaPosition = line.find(',', fieldStart);
        if (commaPosition == std::string::npos) {
            fields.emplace_back(line.substr(fieldStart));
            break;
        }

        fields.emplace_back(
            line.substr(fieldStart, commaPosition - fieldStart));
        fieldStart = commaPosition + 1;
    }

    return fields;
}

[[nodiscard]] bool isExactHeader(
    const std::vector<std::string>& fields) {
    return fields.size() == 4 &&
           fields[0] == "StudentID" &&
           fields[1] == "Name" &&
           fields[2] == "CourseCode" &&
           fields[3] == "Grade";
}

void warnMalformedRow(std::size_t lineNumber,
                      const std::string& reason) {
    std::cerr << "Malformed row skipped (line " << lineNumber
              << "): " << reason << '\n';
}

}  // namespace

std::unordered_map<std::string, StudentInternal> ingestData(
    const std::string& filepath) {
    std::ifstream inputFile(filepath);
    if (!inputFile) {
        throw std::runtime_error("Unable to open CSV file '" + filepath + "'");
    }

    RawStudentMap rawStudents;
    std::string line;
    std::size_t lineNumber = 0;

    while (std::getline(inputFile, line)) {
        ++lineNumber;

        if (!line.empty() && line.back() == '\r') {
            line.pop_back();
        }

        const std::vector<std::string> fields = splitCsvRow(line);

        if (lineNumber == 1 && isExactHeader(fields)) {
            continue;
        }

        if (fields.size() != 4) {
            warnMalformedRow(
                lineNumber,
                "Expected 4 columns, found " +
                    std::to_string(fields.size()));
            continue;
        }

        const std::string& studentId = fields[0];
        const std::string& name = fields[1];
        const std::string& courseCode = fields[2];
        const std::string& rawGrade = fields[3];

        if (!isValidStudentId(studentId)) {
            warnMalformedRow(
                lineNumber,
                "Invalid Student ID '" + studentId + "'");
            continue;
        }

        if (name.empty()) {
            warnMalformedRow(lineNumber, "Name must not be empty");
            continue;
        }

        if (!isValidCourseCode(courseCode)) {
            warnMalformedRow(
                lineNumber,
                "Invalid Course Code '" + courseCode + "'");
            continue;
        }

        double grade = 0.0;
        if (!tryParseGrade(rawGrade, grade)) {
            warnMalformedRow(
                lineNumber,
                "Invalid Grade '" + rawGrade + "'");
            continue;
        }

        auto [studentIterator, wasInserted] = rawStudents.try_emplace(
            studentId,
            name,
            std::vector<CourseRecord>{});

        if (!wasInserted && studentIterator->second.first != name) {
            warnMalformedRow(
                lineNumber,
                "Student ID '" + studentId +
                    "' conflicts with name '" + name + "'");
            continue;
        }

        studentIterator->second.second.push_back(
            CourseRecord{courseCode, grade});
    }

    std::unordered_map<std::string, StudentInternal> completedStudents;
    completedStudents.reserve(rawStudents.size());

    for (auto& [studentId, rawData] : rawStudents) {
        StudentInternal student(
            studentId,
            std::move(rawData.first),
            std::move(rawData.second));
        student.calculateMetrics();

        completedStudents.emplace(studentId, std::move(student));
    }

    return completedStudents;
}

int main() {
    const std::string mockFilepath = "data.csv";

    {
        std::ofstream mockFile(mockFilepath, std::ios::trunc);
        if (!mockFile) {
            std::cerr << "Fatal error: Unable to create '" << mockFilepath
                      << "'\n";
            return 1;
        }

        mockFile
            << "StudentID,Name,CourseCode,Grade\n"
            << "1234567,Ava Rahimi,CS-101,18.5\n"
            << "1234567,Ava Rahimi,MATH-205,16.0\n"
            << "7654321,Noah Karimi,EE-201,13.0\n"
            << "7654321,Noah Karimi,PHYS-110,8.0\n"
            << "12345,Mina Ahmadi,CS-102,15.0\n"
            << "2468101,Arman Salehi,CS101,17.0\n";

        if (!mockFile) {
            std::cerr << "Fatal error: Unable to write '" << mockFilepath
                      << "'\n";
            return 1;
        }
    }

    std::unordered_map<std::string, StudentInternal> students;
    try {
        students = ingestData(mockFilepath);
    } catch (const std::exception& exception) {
        std::cerr << "Fatal ingestion error: " << exception.what() << '\n';
        return 1;
    }

    std::vector<const StudentInternal*> orderedStudents;
    orderedStudents.reserve(students.size());
    for (const auto& [studentId, student] : students) {
        static_cast<void>(studentId);
        orderedStudents.push_back(&student);
    }

    std::sort(
        orderedStudents.begin(),
        orderedStudents.end(),
        [](const StudentInternal* left, const StudentInternal* right) {
            return left->getId() < right->getId();
        });

    constexpr int reportWidth = 62;
    const std::string border(
        static_cast<std::size_t>(reportWidth), '=');
    const std::string tableBorder = "  +------------+----------+";

    std::cout << border << '\n'
              << "       GAME - GRAPH-THEORETIC ACADEMIC REPORT\n"
              << border << '\n';

    if (orderedStudents.empty()) {
        std::cout << "No valid student records were ingested.\n"
                  << border << '\n';
    }

    std::cout << std::fixed << std::setprecision(2);

    for (const StudentInternal* student : orderedStudents) {
        std::cout << "Student ID : " << student->getId() << '\n'
                  << "Name       : " << student->getName() << '\n'
                  << "Courses\n"
                  << tableBorder << '\n'
                  << "  | Code       | Grade    |\n"
                  << tableBorder << '\n';

        for (const CourseRecord& course : student->getCourses()) {
            std::cout << "  | " << std::left << std::setw(10)
                      << course.courseCode << " | "
                      << std::right << std::setw(8) << course.grade
                      << " |\n";
        }

        std::cout << tableBorder << '\n'
                  << "GPA        : " << student->getGpa()
                  << " / 20.00\n"
                  << "Status     : ";

        if (student->getIsProbation()) {
            std::cout << "[WARNING] ACADEMIC PROBATION";
        } else {
            std::cout << "Good Standing";
        }

        std::cout << '\n' << border << '\n';
    }

    try {
        ConflictGraph conflictGraph;
        conflictGraph.buildFromStudents(students);
        conflictGraph.printChromaticBounds();

        int examSlotCount = 0;
        const std::unordered_map<std::string, int> colors =
            conflictGraph.solveDSATUR(examSlotCount);
        static_cast<void>(examSlotCount);

        static_cast<void>(colors);
    } catch (const std::exception& exception) {
        std::cerr << "Fatal graph pipeline error: "
                  << exception.what() << '\n';
        return 1;
    }

    return 0;
}
