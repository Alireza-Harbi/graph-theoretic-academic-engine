#include "RoomCounter.h"

#include <algorithm>
#include <cctype>
#include <map>
#include <regex>
#include <stdexcept>
#include <string>
#include <utility>
#include <vector>

namespace {

[[nodiscard]] std::string trimWhitespace(std::string value) {
    const auto isWhitespace = [](unsigned char character) {
        return std::isspace(character) != 0;
    };
    const auto first = std::find_if_not(
        value.begin(), value.end(), isWhitespace);
    const auto last = std::find_if_not(
        value.rbegin(), value.rend(), isWhitespace).base();

    if (first >= last) {
        return {};
    }

    return std::string(first, last);
}

[[nodiscard]] int parseDay(const std::string& rawDay) {
    if (rawDay.empty()) {
        return 0;
    }

    std::string day;
    day.reserve(rawDay.size());
    for (const unsigned char character : rawDay) {
        day.push_back(static_cast<char>(std::tolower(character)));
    }

    if (day == "mon" || day == "monday") {
        return 0;
    }
    if (day == "tue" || day == "tues" || day == "tuesday") {
        return 1;
    }
    if (day == "wed" || day == "wednesday") {
        return 2;
    }
    if (day == "thu" || day == "thur" ||
        day == "thurs" || day == "thursday") {
        return 3;
    }
    if (day == "fri" || day == "friday") {
        return 4;
    }
    if (day == "sat" || day == "saturday") {
        return 5;
    }
    if (day == "sun" || day == "sunday") {
        return 6;
    }

    throw std::invalid_argument(
        "Unsupported weekday '" + rawDay + "'");
}

[[nodiscard]] int toMinute(int hour, int minute) {
    if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
        throw std::invalid_argument("Time is outside the 24-hour clock");
    }

    return hour * 60 + minute;
}

}  // namespace

std::vector<Meeting> RoomCounter::meetings(const Course& course) {
    std::vector<Meeting> result;
    if (trimWhitespace(course.class_time_schedule).empty()) return result;

    static const std::regex intervalPattern(
        R"(^\s*(?:(mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\s+)?([0-9]{1,2}):([0-9]{2})\s*-\s*([0-9]{1,2}):([0-9]{2})\s*$)",
        std::regex::icase);

    std::size_t intervalStart = 0;
    while (intervalStart <= course.class_time_schedule.size()) {
        const std::size_t separator =
            course.class_time_schedule.find(';', intervalStart);
        const std::string rawInterval = trimWhitespace(
            course.class_time_schedule.substr(
                intervalStart,
                separator == std::string::npos
                    ? std::string::npos
                    : separator - intervalStart));

        if (rawInterval.empty()) {
            throw std::invalid_argument(
                "Course '" + course.course_id +
                "' contains an empty schedule interval");
        }

        std::smatch match;
        if (!std::regex_match(rawInterval, match, intervalPattern)) {
            throw std::invalid_argument(
                "Course '" + course.course_id +
                "' has invalid class_time_schedule interval '" +
                rawInterval + "'");
        }

        const int day = parseDay(match[1].str());
        const int startMinute = toMinute(
            std::stoi(match[2].str()),
            std::stoi(match[3].str()));
        const int endMinute = toMinute(
            std::stoi(match[4].str()),
            std::stoi(match[5].str()));
        if (startMinute >= endMinute) {
            throw std::invalid_argument(
                "Course '" + course.course_id +
                "' schedule interval must end after it starts");
        }

        result.push_back({day, startMinute, endMinute, rawInterval});

        if (separator == std::string::npos) {
            break;
        }
        intervalStart = separator + 1;
    }
    return result;
}

int RoomCounter::minimumRoomsNeeded(
    const std::vector<Course>& courses) {
    std::map<int, std::vector<std::pair<int, int>>> eventsByDay;
    for (const Course& course : courses) {
        for (const auto& meeting : meetings(course)) {
            eventsByDay[meeting.day].emplace_back(meeting.start, 1);
            eventsByDay[meeting.day].emplace_back(meeting.end, -1);
        }
    }

    int minimumRooms = 0;
    for (auto& [day, events] : eventsByDay) {
        static_cast<void>(day);
        std::sort(
            events.begin(),
            events.end(),
            [](const auto& left, const auto& right) {
                if (left.first != right.first) {
                    return left.first < right.first;
                }
                return left.second < right.second;
            });

        int activeClasses = 0;
        for (const auto& [minute, delta] : events) {
            static_cast<void>(minute);
            activeClasses += delta;
            minimumRooms = std::max(minimumRooms, activeClasses);
        }
    }

    return minimumRooms;
}
