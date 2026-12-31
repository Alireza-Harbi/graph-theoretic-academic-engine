#include "AcademicAnalysis.h"
#include "JsonSerializer.h"

#include <algorithm>
#include <cmath>
#include <iomanip>
#include <set>
#include <sstream>
#include <tuple>

namespace academic {
namespace {
using namespace std;
using JsonSerializer::quote;

struct Entry {
    string course;
    Meeting time;
};

// Among meetings that started earlier today, exactly those that have
// not ended yet overlap the next start. Endpoints that touch are allowed.
vector<Overlap> findOverlaps(const Student& student, const Report& report) {
    vector<Entry> events;
    for (const auto& code : student.enrolled_courses) {
        for (const auto& time : report.meetings.at(code)) {
            events.push_back({code, time});
        }
    }
    sort(events.begin(), events.end(), [](const Entry& a, const Entry& b) {
        return tie(a.time.day, a.time.start, a.course, a.time.end)
             < tie(b.time.day, b.time.start, b.course, b.time.end);
    });
    vector<Overlap> conflicts;
    multimap<int, const Entry*> active;
    int day = -1;
    for (const auto& event : events) {
        if (event.time.day != day) {
            day = event.time.day;
            active.clear();
        }
        active.erase(active.begin(), active.upper_bound(event.time.start));
        for (const auto& item : active) {
            const auto& other = *item.second;
            if (other.course == event.course) continue;
            conflicts.push_back({other.course, event.course, other.time.raw, event.time.raw});
        }
        active.emplace(event.time.end, &event);
    }
    return conflicts;
}

void analyzePrerequisites(const vector<Course>& catalog, Report& report) {
    set<string> codes, missing;
    for (const auto& c : catalog) codes.insert(c.course_id);
    for (const auto& c : catalog) {
        for (const auto& p : c.prerequisite_edges) {
            if (!codes.count(p)) missing.insert(p);
        }
    }
    // Canceling a course can leave a requirement outside the catalog.
    // A partial order on the remaining rows would conceal that problem.
    if (!missing.empty()) {
        report.unknownPrerequisites.assign(missing.begin(), missing.end());
        return;
    }
    PrerequisiteDAG dag;
    dag.buildFromCourses(catalog);
    report.prerequisites = dag.analyze();
}

double round2(double n) {
    return round(n * 100) / 100;
}

template<class Items, class Write>
void writeArray(ostream& out, const Items& items, Write write) {
    out << '[';
    bool first = true;
    for (const auto& item : items) {
        if (!first) out << ',';
        first = false;
        write(item);
    }
    out << ']';
}

void strings(ostream& out, const vector<string>& values) {
    writeArray(out, values, [&](const auto& value) { out << quote(value); });
}

void overlaps(ostream& out, const vector<Overlap>& values) {
    writeArray(out, values, [&](const auto& o) {
        out << R"({"courseCode1":)" << quote(o.first)
            << R"(,"courseCode2":)" << quote(o.second)
            << R"(,"time1":)" << quote(o.firstTime)
            << R"(,"time2":)" << quote(o.secondTime) << '}';
    });
}

void writeColoring(ostream& out, const ColoringResult& c, const vector<Course>& courses) {
    out << R"({"algorithm":"DSATUR-C++","lowerBound":)" << c.lowerBound
        << R"(,"upperBound":)" << c.upperBound
        << R"(,"isOptimal":)" << boolalpha << c.isOptimal << R"(,"clique":)";
    strings(out, c.clique);
    out << R"(,"colors":{)";
    bool first = true;
    for (const auto& course : courses) {
        if (!first) out << ',';
        first = false;
        out << quote(course.course_id) << ':' << c.colors.at(course.course_id);
    }
    out << "}}";
}

}  // namespace

ConflictGraph examGraph(const EngineData& data) {
    ConflictGraph graph;
    for (const auto& c : data.course_roster) graph.addEnrollmentGroup({c.course_id});
    for (const auto& s : data.student_roster) graph.addEnrollmentGroup(s.enrolled_courses);
    return graph;
}

Report analyze(const EngineData& data) {
    Report report;
    map<string, const Course*> catalog;
    for (const auto& course : data.course_roster) {
        catalog.emplace(course.course_id, &course);
        report.meetings.emplace(course.course_id, RoomCounter::meetings(course));
    }
    report.rooms = RoomCounter::minimumRoomsNeeded(data.course_roster);
    analyzePrerequisites(data.course_roster, report);
    double total = 0;
    for (const auto& student : data.student_roster) {
        total += student.average_score;
        report.enrollments += student.grades.size();
        auto collisions = findOverlaps(student, report);
        if (!collisions.empty()) report.conflicts.emplace(student.student_id, std::move(collisions));
        for (const auto& code : student.enrolled_courses) {
            vector<string> missing;
            for (const auto& pre : catalog.at(code)->prerequisite_edges) {
                if (!student.grades.count(pre)) missing.push_back(pre);
            }
            if (!missing.empty()) {
                report.violations.push_back({student.student_id, code, std::move(missing)});
            }
        }
    }
    if (!data.student_roster.empty()) report.meanGpa = round2(total / data.student_roster.size());
    report.coloring = examGraph(data).analyzeDSATUR();
    return report;
}

string stateJson(const EngineData& data, const Report& report) {
    map<string, const Course*> courses;
    map<string, const Student*> students;
    for (const auto& c : data.course_roster) courses.emplace(c.course_id, &c);
    for (const auto& s : data.student_roster) students.emplace(s.student_id, &s);

    ostringstream out;
    out << boolalpha << setprecision(15)
        << R"({"totalStudents":)" << students.size()
        << R"(,"totalCourses":)" << courses.size()
        << R"(,"totalEnrollments":)" << report.enrollments
        << R"(,"averageGPA":)" << report.meanGpa
        << R"(,"minimumRooms":)" << report.rooms << R"(,"curriculum":{"order":)";
    strings(out, report.prerequisites.topological_order);
    out << R"(,"longestPath":)" << report.prerequisites.longest_path
        << R"(,"cycleCourse":)" << quote(report.prerequisites.cycle_course)
        << R"(,"unknown":)";
    strings(out, report.unknownPrerequisites);
    out << R"(},"coloringAnalysis":)";
    writeColoring(out, report.coloring, data.course_roster);

    out << R"(,"courses":)";
    writeArray(out, data.course_roster, [&](const Course& c) {
        out << R"({"code":)" << quote(c.course_id)
            << R"(,"schedule":)" << quote(c.class_time_schedule)
            << R"(,"averageGrade":)" << round2(c.class_average) << R"(,"prerequisites":)";
        strings(out, c.prerequisite_edges);
        out << R"(,"meetings":)";
        writeArray(out, report.meetings.at(c.course_id), [&](const Meeting& m) {
            out << R"({"day":)" << m.day << R"(,"start":)" << m.start
                << R"(,"end":)" << m.end << R"(,"raw":)" << quote(m.raw) << '}';
        });
        out << R"(,"students":)";
        writeArray(out, c.enrolled_students, [&](const string& id) {
            const auto& s = *students.at(id);
            out << R"({"studentId":)" << quote(id) << R"(,"name":)" << quote(s.student_name)
                << R"(,"grade":)" << s.grades.at(c.course_id) << '}';
        });
        out << '}';
    });
    out << R"(,"students":)";
    writeArray(out, data.student_roster, [&](const Student& s) {
        out << R"({"id":)" << quote(s.student_id) << R"(,"name":)" << quote(s.student_name)
            << R"(,"gpa":)" << round2(s.average_score) << R"(,"courses":)";
        writeArray(out, s.enrolled_courses, [&](const string& code) {
            const auto& course = *courses.at(code);
            out << R"({"courseCode":)" << quote(code) << R"(,"grade":)" << s.grades.at(code)
                << R"(,"schedule":)" << quote(course.class_time_schedule) << R"(,"prerequisites":)";
            strings(out, course.prerequisite_edges);
            out << '}';
        });
        const auto it = report.conflicts.find(s.student_id);
        out << R"(,"hasConflicts":)" << (it != report.conflicts.end()) << R"(,"conflicts":)";
        if (it == report.conflicts.end()) out << "[]";
        else overlaps(out, it->second);
        out << '}';
    });
    out << R"(,"prerequisiteViolations":)";
    writeArray(out, report.violations, [&](const auto& v) {
        out << R"({"studentId":)" << quote(v.studentId)
            << R"(,"studentName":)" << quote(students.at(v.studentId)->student_name)
            << R"(,"courseCode":)" << quote(v.course) << R"(,"missingPrerequisites":)";
        strings(out, v.missing);
        out << '}';
    });
    out << '}';
    return out.str();
}

}  // namespace academic
