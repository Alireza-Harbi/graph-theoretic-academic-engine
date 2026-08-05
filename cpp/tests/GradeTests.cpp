#include <cmath>
#include <filesystem>
#include <fstream>
#include <iostream>
#include <stdexcept>
#include <string>

#include "DataLoader.h"
#include "Grade.h"

namespace {

void require(bool condition, const std::string& message) {
    if (!condition) {
        throw std::runtime_error(message);
    }
}

void verifySharedGradeCases(const std::filesystem::path& fixturePath) {
    std::ifstream fixture(fixturePath);
    require(fixture.good(), "Unable to open shared Grade fixture");

    std::string line;
    std::getline(fixture, line);  // Header
    std::size_t lineNumber = 1;
    while (std::getline(fixture, line)) {
        ++lineNumber;
        if (!line.empty() && line.back() == '\r') {
            line.pop_back();
        }
        if (line.empty()) {
            continue;
        }

        const std::size_t firstTab = line.find('\t');
        const std::size_t secondTab = line.find('\t', firstTab + 1);
        require(firstTab != std::string::npos,
                "Malformed shared Grade fixture at line " +
                    std::to_string(lineNumber));

        const std::string input = line.substr(0, firstTab);
        const std::string validField = line.substr(
            firstTab + 1,
            secondTab == std::string::npos
                ? std::string::npos
                : secondTab - firstTab - 1);
        const bool expectedValid = validField == "true";
        const std::string normalized =
            secondTab == std::string::npos
                ? std::string()
                : line.substr(secondTab + 1);
        const std::optional<float> parsed =
            academic::parseOverallGrade(input);

        require(parsed.has_value() == expectedValid,
                "C++ Grade validity mismatch for '" + input + "'");
        if (expectedValid) {
            require(std::fabs(*parsed - std::stof(normalized)) < 0.0001F,
                    "C++ Grade value mismatch for '" + input + "'");
        }
    }
}

const Student& findStudent(const EngineData& data,
                           const std::string& studentId) {
    for (const Student& student : data.student_roster) {
        if (student.student_id == studentId) {
            return student;
        }
    }
    throw std::runtime_error("Student not loaded: " + studentId);
}

const Course& findCourse(const EngineData& data,
                         const std::string& courseId) {
    for (const Course& course : data.course_roster) {
        if (course.course_id == courseId) {
            return course;
        }
    }
    throw std::runtime_error("Course not loaded: " + courseId);
}

void verifyLoaderCalculations(const std::filesystem::path& csvPath) {
    {
        std::ofstream csv(csvPath, std::ios::trunc);
        require(csv.good(), "Unable to create temporary Grade CSV");
        csv << "StudentID,Name,CourseCode,Grade,ClassTimeSchedule,PrerequisiteEdges\n"
            << "1234567,Ava Rahimi,CS-101,18.5,,\n"
            << "1234567,Ava Rahimi,MATH-102,17.5,,\n"
            << "2345678,Noah Karimi,EE-201,0,,\n"
            << "3456789,Mina Ahmadi,PHYS-103,20,,\n";
    }

    const EngineData data = DataLoader::loadCsv(csvPath.string());
    require(data.student_roster.size() == 3, "Expected three students");
    require(data.course_roster.size() == 4, "Expected four courses");
    require(std::fabs(findStudent(data, "1234567").average_score - 18.0F) <
                0.0001F,
            "C++ GPA must average 18.5 and 17.5 to 18");
    require(std::fabs(findCourse(data, "CS-101").class_average - 18.5F) <
                0.0001F,
            "C++ must preserve 18.5 as the course average");
    require(findStudent(data, "2345678").average_score == 0.0F,
            "C++ must preserve Grade 0");
    require(findStudent(data, "3456789").average_score == 20.0F,
            "C++ must preserve Grade 20");
}

}  // namespace

int main(int argc, char* argv[]) {
    try {
        require(argc == 3,
                "Usage: grade_tests <grade-cases.tsv> <temporary-data.csv>");
        const std::filesystem::path fixturePath(argv[1]);
        const std::filesystem::path csvPath(argv[2]);

        verifySharedGradeCases(fixturePath);
        verifyLoaderCalculations(csvPath);
        std::filesystem::remove(csvPath);

        std::cout << "C++ Grade parsing and GPA tests passed\n";
        return 0;
    } catch (const std::exception& error) {
        std::cerr << "C++ Grade test failed: " << error.what() << '\n';
        return 1;
    }
}
