#ifndef ACADEMIC_GRADE_H
#define ACADEMIC_GRADE_H

#include <cctype>
#include <optional>
#include <regex>
#include <stdexcept>
#include <string>
#include <string_view>

namespace academic {

// Canonical Grade format: one complete decimal value in the inclusive range
// 0-20. The grammar intentionally rejects signs, scientific notation, partial
// numeric values, and slash-delimited midterm/final pairs.
[[nodiscard]] inline std::optional<float> parseOverallGrade(
    std::string_view rawValue) {
    std::size_t first = 0;
    std::size_t last = rawValue.size();
    while (first < last &&
           std::isspace(static_cast<unsigned char>(rawValue[first])) != 0) {
        ++first;
    }
    while (last > first &&
           std::isspace(static_cast<unsigned char>(rawValue[last - 1])) != 0) {
        --last;
    }

    const std::string value(rawValue.substr(first, last - first));
    static const std::regex gradePattern(
        R"(^(20(\.0+)?|([0-9]|1[0-9])(\.[0-9]+)?)$)");
    if (!std::regex_match(value, gradePattern)) {
        return std::nullopt;
    }

    try {
        std::size_t parsedCharacters = 0;
        const float grade = std::stof(value, &parsedCharacters);
        if (parsedCharacters != value.size() ||
            grade < 0.0F || grade > 20.0F) {
            return std::nullopt;
        }
        return grade;
    } catch (const std::invalid_argument&) {
        return std::nullopt;
    } catch (const std::out_of_range&) {
        return std::nullopt;
    }
}

}  // namespace academic

#endif
