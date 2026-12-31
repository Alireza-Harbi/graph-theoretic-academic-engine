#include "DataLoader.h"

#include <algorithm>
#include <cctype>
#include <cstddef>
#include <fstream>
#include <regex>
#include <stdexcept>
#include <string>
#include <unordered_map>
#include <unordered_set>
#include <utility>
#include <vector>

#include "Grade.h"

namespace {

constexpr float passingScore = 10.0F;

struct StudentAccumulator {
    Student student;
    float total_score = 0.0F;
    std::size_t score_count = 0;
    std::unordered_set<std::string> passed_course_ids;
};

struct CourseAccumulator {
    Course course;
    float total_score = 0.0F;
    std::size_t score_count = 0;
    std::unordered_set<std::string> enrolled_student_ids;
};

void stripCarriageReturns(std::string& value) {
    value.erase(
        std::remove(value.begin(), value.end(), '\r'),
        value.end());
}

void removeUtf8Bom(std::string& value) {
    static constexpr unsigned char bom[] = {0xEFU, 0xBBU, 0xBFU};
    if (value.size() >= 3 &&
        static_cast<unsigned char>(value[0]) == bom[0] &&
        static_cast<unsigned char>(value[1]) == bom[1] &&
        static_cast<unsigned char>(value[2]) == bom[2]) {
        value.erase(0, 3);
    }
}

[[nodiscard]] std::vector<std::string> parseCsvRow(
    const std::string& rawLine,
    std::size_t lineNumber) {
    std::string line = rawLine;
    stripCarriageReturns(line);

    std::vector<std::string> fields;
    std::string field;
    bool insideQuotes = false;

    for (std::size_t index = 0; index < line.size(); ++index) {
        const char character = line[index];

        if (character == '"') {
            if (insideQuotes &&
                index + 1 < line.size() &&
                line[index + 1] == '"') {
                field.push_back('"');
                ++index;
            } else {
                insideQuotes = !insideQuotes;
            }
        } else if (character == ',' && !insideQuotes) {
            stripCarriageReturns(field);
            fields.push_back(std::move(field));
            field.clear();
        } else {
            field.push_back(character);
        }
    }

    if (insideQuotes) {
        throw std::runtime_error(
            "Unterminated quoted CSV field at line " +
            std::to_string(lineNumber));
    }

    stripCarriageReturns(field);
    fields.push_back(std::move(field));

    for (std::string& parsedField : fields) {
        stripCarriageReturns(parsedField);
    }

    return fields;
}

[[nodiscard]] bool isEnrollmentHeader(
    const std::vector<std::string>& fields) {
    const bool hasBaseColumns =
           (fields.size() >= 4 && fields.size() <= 6) &&
           fields[0] == "StudentID" &&
           fields[1] == "Name" &&
           fields[2] == "CourseCode" &&
           fields[3] == "Grade";
    const bool hasScheduleColumn =
        fields.size() < 5 ||
        fields[4] == "ClassTimeSchedule";
    const bool hasPrerequisiteColumn =
        fields.size() < 6 ||
        fields[5] == "PrerequisiteEdges";
    return hasBaseColumns &&
           hasScheduleColumn &&
           hasPrerequisiteColumn;
}

template <typename Value>
void sortAndRemoveDuplicates(std::vector<Value>& values) {
    std::sort(values.begin(), values.end());
    values.erase(
        std::unique(values.begin(), values.end()),
        values.end());
}

[[nodiscard]] std::vector<std::string> parseStringList(
    const std::string& rawList) {
    std::vector<std::string> values;
    std::size_t valueStart = 0;

    while (valueStart <= rawList.size()) {
        const std::size_t separator = rawList.find(';', valueStart);
        std::string value = rawList.substr(
            valueStart,
            separator == std::string::npos
                ? std::string::npos
                : separator - valueStart);
        value.erase(
            std::remove_if(
                value.begin(),
                value.end(),
                [](unsigned char character) {
                    return std::isspace(character) != 0;
                }),
            value.end());

        if (!value.empty()) {
            values.push_back(std::move(value));
        }

        if (separator == std::string::npos) {
            break;
        }
        valueStart = separator + 1;
    }

    sortAndRemoveDuplicates(values);
    return values;
}

[[nodiscard]] bool matchesStrictPattern(
    const std::string& value,
    const std::regex& pattern) {
    return std::regex_match(value, pattern);
}

[[nodiscard]] bool isValidStudentId(const std::string& studentId) {
    static const std::regex studentIdPattern(R"(^\d{4,7}$)");
    return matchesStrictPattern(studentId, studentIdPattern);
}

[[nodiscard]] bool isValidCourseId(const std::string& courseId) {
    static const std::regex courseIdPattern(
        R"(^[A-Z0-9-]{2,10}$)");
    return matchesStrictPattern(courseId, courseIdPattern);
}

}  // namespace

EngineData DataLoader::loadCsv(const std::string& filepath, bool strict) {
    std::ifstream inputFile(filepath, std::ios::binary);
    if (!inputFile) {
        throw std::runtime_error(
            "Unable to open CSV file '" + filepath + "'");
    }

    return readCsv(inputFile, strict);
}

EngineData DataLoader::readCsv(std::istream& inputFile, bool strict) {
    const auto handleMalformedRow = [strict](std::size_t line, const std::string& reason) {
        if (strict) {
            throw std::invalid_argument("Invalid CSV row " + std::to_string(line) +
                                        " (" + reason + ")");
        }
    };
    std::unordered_map<std::string, StudentAccumulator> students;
    std::unordered_map<std::string, CourseAccumulator> courses;

    std::string line;
    std::size_t lineNumber = 0;
    std::size_t expectedColumnCount = 0;
    while (std::getline(inputFile, line)) {
        ++lineNumber;
        stripCarriageReturns(line);

        std::vector<std::string> fields =
            parseCsvRow(line, lineNumber);
        if (lineNumber == 1 && !fields.empty()) {
            removeUtf8Bom(fields.front());
        }

        if (lineNumber == 1 && isEnrollmentHeader(fields)) {
            expectedColumnCount = fields.size();
            continue;
        }

        if (expectedColumnCount == 0) {
            expectedColumnCount = fields.size();
        }

        if ((expectedColumnCount < 4 || expectedColumnCount > 6) ||
            fields.size() != expectedColumnCount) {
            handleMalformedRow(
                lineNumber,
                "Expected " +
                    (expectedColumnCount < 4 || expectedColumnCount > 6
                         ? std::string("4 to 6")
                         : std::to_string(expectedColumnCount)) +
                    " columns, found " +
                    std::to_string(fields.size()));
            continue;
        }

        const std::string& studentId = fields[0];
        const std::string& studentName = fields[1];
        const std::string& courseId = fields[2];
        const std::string& rawScore = fields[3];
        const std::string classTimeSchedule =
            fields.size() >= 5 ? fields[4] : std::string();
        const std::vector<std::string> prerequisiteEdges =
            fields.size() >= 6
                ? parseStringList(fields[5])
                : std::vector<std::string>{};

        // The web app can add a course before its first enrollment.
        const bool courseOnly = studentId.empty() && studentName.empty() && rawScore.empty();
        if (!courseOnly && (studentId.empty() || studentName.empty())) {
            handleMalformedRow(
                lineNumber,
                "StudentID, Name, and CourseCode must not be empty");
            continue;
        }

        if (!courseOnly && !isValidStudentId(studentId)) {
            handleMalformedRow(
                lineNumber,
                "Invalid Student ID '" + studentId + "'");
            continue;
        }

        if (!isValidCourseId(courseId)) {
            handleMalformedRow(
                lineNumber,
                "Invalid Course Code '" + courseId + "'");
            continue;
        }

        const auto parsedScore = academic::parseOverallGrade(rawScore);
        if (!courseOnly && !parsedScore.has_value()) {
            handleMalformedRow(
                lineNumber,
                "Invalid Grade '" + rawScore + "'");
            continue;
        }

        const auto existingCourse = courses.find(courseId);
        if (existingCourse != courses.end() &&
            !classTimeSchedule.empty() &&
            !existingCourse->second.course.class_time_schedule.empty() &&
            existingCourse->second.course.class_time_schedule !=
                classTimeSchedule) {
            handleMalformedRow(
                lineNumber,
                "Course ID '" + courseId +
                    "' conflicts with class schedule '" +
                    classTimeSchedule + "'");
            continue;
        }
        if (existingCourse != courses.end() &&
            !prerequisiteEdges.empty() &&
            !existingCourse->second.course.prerequisite_edges.empty() &&
            existingCourse->second.course.prerequisite_edges !=
                prerequisiteEdges) {
            handleMalformedRow(
                lineNumber,
                "Course ID '" + courseId +
                    "' has conflicting prerequisite edges");
            continue;
        }

        const auto previous = students.find(studentId);
        if (!courseOnly && previous != students.end() &&
            previous->second.student.student_name != studentName) {
            handleMalformedRow(lineNumber, "Conflicting name for student '" + studentId + "'");
            continue;
        }

        auto [courseIterator, courseInserted] =
            courses.try_emplace(courseId);
        CourseAccumulator& courseData = courseIterator->second;
        if (courseInserted) {
            courseData.course.course_name = courseId;
            courseData.course.course_id = courseId;
            courseData.course.number_of_students = 0;
            courseData.course.class_average = 0.0F;
            courseData.course.class_time_schedule =
                classTimeSchedule;
            courseData.course.prerequisite_edges =
                prerequisiteEdges;
        } else if (
            courseData.course.class_time_schedule.empty() &&
            !classTimeSchedule.empty()) {
            courseData.course.class_time_schedule =
                classTimeSchedule;
        }
        if (courseData.course.prerequisite_edges.empty() &&
            !prerequisiteEdges.empty()) {
            courseData.course.prerequisite_edges =
                prerequisiteEdges;
        }

        if (courseOnly) continue;

        const float score = *parsedScore;
        auto [studentIterator, studentInserted] =
            students.try_emplace(studentId);
        StudentAccumulator& studentData = studentIterator->second;
        if (studentInserted) {
            studentData.student.student_name = studentName;
            studentData.student.student_id = studentId;
            studentData.student.midterm_score = 0.0F;
            studentData.student.final_score = 0.0F;
            studentData.student.average_score = 0.0F;
        }

        auto& grades = studentData.student.grades;
        if (!grades.emplace(courseId, std::stod(rawScore)).second) {
            handleMalformedRow(lineNumber, "Duplicate enrollment for " + studentId + " in " + courseId);
            continue;
        }
        studentData.student.enrolled_courses.push_back(courseId);
        if (score >= passingScore &&
            studentData.passed_course_ids.insert(courseId).second) {
            studentData.student.passed_courses.push_back(courseId);
        }
        studentData.total_score += score;
        ++studentData.score_count;

        if (courseData.enrolled_student_ids.insert(studentId).second) {
            courseData.course.enrolled_students.push_back(studentId);
        }
        courseData.total_score += score;
        ++courseData.score_count;
    }

    if (inputFile.bad()) throw std::runtime_error("Failed to read CSV data");

    EngineData data;
    data.student_roster.reserve(students.size());
    for (auto& [studentId, accumulator] : students) {
        static_cast<void>(studentId);
        Student& student = accumulator.student;
        if (accumulator.score_count != 0) {
            student.average_score =
                accumulator.total_score /
                static_cast<float>(accumulator.score_count);
        }
        sortAndRemoveDuplicates(student.enrolled_courses);
        sortAndRemoveDuplicates(student.passed_courses);
        data.student_roster.push_back(std::move(student));
    }

    data.course_roster.reserve(courses.size());
    for (auto& [courseId, accumulator] : courses) {
        static_cast<void>(courseId);
        Course& course = accumulator.course;
        course.number_of_students = static_cast<int>(
            course.enrolled_students.size());
        if (accumulator.score_count != 0) {
            course.class_average =
                accumulator.total_score /
                static_cast<float>(accumulator.score_count);
        }
        sortAndRemoveDuplicates(course.enrolled_students);
        data.course_roster.push_back(std::move(course));
    }

    std::sort(
        data.student_roster.begin(),
        data.student_roster.end(),
        [](const Student& left, const Student& right) {
            return left.student_id < right.student_id;
        });
    std::sort(
        data.course_roster.begin(),
        data.course_roster.end(),
        [](const Course& left, const Course& right) {
            return left.course_id < right.course_id;
        });

    return data;
}
