#include "JsonSerializer.h"

#include <sstream>
#include <string>
#include <vector>

namespace {

[[nodiscard]] std::string escapeJsonString(
    const std::string& value) {
    std::stringstream escaped;

    for (const unsigned char character : value) {
        switch (character) {
            case '"':
                escaped << "\\\"";
                break;
            case '\\':
                escaped << "\\\\";
                break;
            case '\b':
                escaped << "\\b";
                break;
            case '\f':
                escaped << "\\f";
                break;
            case '\n':
                escaped << "\\n";
                break;
            case '\r':
                escaped << "\\r";
                break;
            case '\t':
                escaped << "\\t";
                break;
            default:
                if (character < 0x20U) {
                    static constexpr char hexDigits[] =
                        "0123456789abcdef";
                    escaped << "\\u00"
                            << hexDigits[(character >> 4U) & 0x0FU]
                            << hexDigits[character & 0x0FU];
                } else {
                    escaped << static_cast<char>(character);
                }
                break;
        }
    }

    return escaped.str();
}

void appendStringArray(std::stringstream& json,
                       const std::vector<std::string>& values,
                       const std::string& indentation) {
    json << "[\n";
    for (std::size_t index = 0; index < values.size(); ++index) {
        json << indentation << "  \""
             << escapeJsonString(values[index]) << '"';
        if (index + 1 < values.size()) {
            json << ',';
        }
        json << '\n';
    }
    json << indentation << ']';
}

void appendAlerts(std::stringstream& json,
                  const std::vector<Alert>& alerts) {
    if (alerts.empty()) {
        json << "[]";
        return;
    }

    json << "[";
    json << '\n';

    for (std::size_t index = 0; index < alerts.size(); ++index) {
        const Alert& alert = alerts[index];
        json << "    {\n"
             << "      \"type\": \""
             << escapeJsonString(alert.type) << "\",\n"
             << "      \"severity\": \""
             << escapeJsonString(alert.severity) << "\",\n"
             << "      \"message\": \""
             << escapeJsonString(alert.message) << "\"\n"
             << "    }";
        if (index + 1 < alerts.size()) {
            json << ',';
        }
        json << '\n';
    }

    json << "  ]";
}

void appendConflictGraph(
    std::stringstream& json,
    const ConflictGraphAnalysis& graph) {
    json << "{\n"
         << "      \"vertices\": ";
    appendStringArray(json, graph.vertices, "      ");
    json << ",\n"
         << "      \"edges\": [";
    if (!graph.edges.empty()) {
        json << '\n';
    }

    for (std::size_t index = 0; index < graph.edges.size(); ++index) {
        const GraphEdge& edge = graph.edges[index];
        json << "        [\""
             << escapeJsonString(edge.source) << "\", \""
             << escapeJsonString(edge.target) << "\"]";
        if (index + 1 < graph.edges.size()) {
            json << ',';
        }
        json << '\n';
    }
    json << "      ],\n"
         << "      \"colors\": {";
    if (!graph.coloring_result.colors.empty()) {
        json << '\n';
    }

    std::size_t colorIndex = 0;
    for (const auto& [courseId, color] :
         graph.coloring_result.colors) {
        json << "        \"" << escapeJsonString(courseId)
             << "\": " << color;
        if (++colorIndex < graph.coloring_result.colors.size()) {
            json << ',';
        }
        json << '\n';
    }
    json << "      }\n"
         << "    }";
}

void appendPrerequisiteGraph(
    std::stringstream& json,
    const PrerequisiteDAGAnalysis& graph) {
    json << "{\n"
         << "      \"vertices\": ";
    appendStringArray(json, graph.vertices, "      ");
    json << ",\n"
         << "      \"edges\": [";
    if (!graph.edges.empty()) {
        json << '\n';
    }

    for (std::size_t index = 0; index < graph.edges.size(); ++index) {
        const GraphEdge& edge = graph.edges[index];
        json << "        [\""
             << escapeJsonString(edge.source) << "\", \""
             << escapeJsonString(edge.target) << "\"]";
        if (index + 1 < graph.edges.size()) {
            json << ',';
        }
        json << '\n';
    }
    json << "      ]\n"
         << "    }";
}

}  // namespace

std::string JsonSerializer::exportFatJSON(const EngineData& data) {
    const std::vector<std::string> courseColumns = {
        "course_name",
        "course_id",
        "class_section",
        "number_of_students",
        "class_average",
        "class_time_schedule",
        "prerequisite_formula",
        "prerequisite_edges",
        "enrolled_students"
    };
    const std::vector<std::string> studentColumns = {
        "student_name",
        "student_id",
        "activities",
        "midterm_score",
        "final_score",
        "average_score",
        "enrolled_courses",
        "passed_courses"
    };

    std::stringstream json;
    json << "{\n"
         << "  \"schema\": {\n"
         << "    \"course_roster\": ";
    appendStringArray(json, courseColumns, "    ");
    json << ",\n"
         << "    \"student_roster\": ";
    appendStringArray(json, studentColumns, "    ");
    json << "\n"
         << "  },\n"
         << "  \"pages\": {\n"
         << "    \"dashboard\": {\n"
         << "      \"minimum_rooms_needed\": "
         << data.minimum_rooms_needed << "\n"
         << "    }\n"
         << "  },\n"
         << "  \"graphs\": {\n"
         << "    \"conflict\": ";
    appendConflictGraph(json, data.conflict_graph);
    json << ",\n"
         << "    \"prerequisite\": ";
    appendPrerequisiteGraph(json, data.prerequisite_graph);
    json << "\n"
         << "  },\n"
         << "  \"math_proofs\": {\n"
         << "    \"last_operation\": \""
         << escapeJsonString(data.conflict_graph.proof) << "\"\n"
         << "  },\n"
         << "  \"alerts\": ";
    appendAlerts(json, data.alerts);
    json << ",\n"
         << "  \"schedule\": {},\n"
         << "  \"audit\": {\n"
         << "    \"topological_order\": ";
    appendStringArray(
        json,
        data.prerequisite_graph.topological_order,
        "    ");
    json << ",\n"
         << "    \"longest_path\": "
         << data.prerequisite_graph.longest_path << ",\n"
         << "    \"has_cycles\": "
         << (data.prerequisite_graph.has_cycles
                 ? "true"
                 : "false")
         << "\n"
         << "  }\n"
         << '}';

    return json.str();
}

std::string JsonSerializer::quote(const std::string& value) {
    return '"' + escapeJsonString(value) + '"';
}
