#include <emscripten/bind.h>
#include <emscripten/val.h>
#include <unordered_map>
#include <vector>
#include <string>
#include <fstream>

#include "DataLoader.h"
#include "JsonSerializer.h"
#include "GraphEngine.h"
#include "PrerequisiteEngine.h"
#include "RoomCounter.h"

using namespace emscripten;

std::string getEngineStateJSON(const std::string& csvContent) {
#ifdef EMSCRIPTEN
    // Emscripten MEMFS allows writing a virtual file synchronously
    std::ofstream out("data.csv");
    out << csvContent;
    out.close();
    EngineData data = DataLoader::loadCsv("data.csv");
    return JsonSerializer::exportFatJSON(data);
#else
    // Stub for non-emscripten builds if this file were ever compiled natively
    return "{}";
#endif
}

int minimumRoomsNeededWasm(val jsCourses) {
    std::vector<Course> courses;
    unsigned length = jsCourses["length"].as<unsigned>();
    for (unsigned i = 0; i < length; ++i) {
        val jsCourse = jsCourses[i];
        Course c;
        c.course_id = jsCourse["courseCode"].as<std::string>();
        c.class_time_schedule = jsCourse["schedule"].as<std::string>();
        courses.push_back(c);
    }
    return RoomCounter::minimumRoomsNeeded(courses);
}

val analyzePrerequisiteDAGWasm(val jsCourses) {
    std::vector<Course> courses;
    unsigned length = jsCourses["length"].as<unsigned>();
    for (unsigned i = 0; i < length; ++i) {
        val c = jsCourses[i];
        Course course;
        course.course_id = c["courseCode"].as<std::string>();
        
        val prereqs = c["prerequisites"];
        std::vector<std::string> preList;
        unsigned plen = prereqs["length"].as<unsigned>();
        for (unsigned j = 0; j < plen; ++j) {
            preList.push_back(prereqs[j].as<std::string>());
        }
        course.prerequisite_edges = preList;
        courses.push_back(course);
    }
    
    PrerequisiteDAG dag;
    dag.buildFromCourses(courses);
    auto analysis = dag.analyze();
    
    val res = val::object();
    val jsOrder = val::array();
    for (size_t i = 0; i < analysis.topological_order.size(); ++i) {
        jsOrder.set(i, analysis.topological_order[i]);
    }
    res.set("topological_order", jsOrder);
    res.set("longest_path", analysis.longest_path);
    res.set("has_cycles", analysis.has_cycles);
    return res;
}

val solveDSATURWasm(val jsStudents) {
    std::unordered_map<std::string, GraphStudent> studentsMap;
    
    unsigned length = jsStudents["length"].as<unsigned>();
    for (unsigned i = 0; i < length; ++i) {
        val s = jsStudents[i];
        std::string sid = s["id"].as<std::string>();
        std::string sname = s["name"].as<std::string>();
        std::vector<CourseRecord> crecords;
        
        val courses = s["courses"];
        unsigned clen = courses["length"].as<unsigned>();
        for (unsigned j = 0; j < clen; ++j) {
            val c = courses[j];
            crecords.push_back({c["courseCode"].as<std::string>(), c["grade"].as<double>()});
        }
        studentsMap.emplace(sid, GraphStudent(sid, sname, crecords));
    }
    
    ConflictGraph cg;
    cg.buildFromStudents(studentsMap);
    const ColoringResult analysis = cg.analyzeDSATUR();
    
    val res = val::object();
    val jsColors = val::object();
    for (const auto& pair : analysis.colors) {
        jsColors.set(pair.first, pair.second);
    }
    res.set("colors", jsColors);
    res.set("algorithm", std::string("DSATUR-WASM"));
    res.set("lowerBound", analysis.lowerBound);
    res.set("upperBound", analysis.upperBound);
    res.set("isOptimal", analysis.isOptimal);
    return res;
}

EMSCRIPTEN_BINDINGS(engine_module) {
    function("getEngineStateJSON", &getEngineStateJSON);
    function("minimumRoomsNeeded", &minimumRoomsNeededWasm);
    function("analyzePrerequisiteDAG", &analyzePrerequisiteDAGWasm);
    function("solveDSATUR", &solveDSATURWasm);
}
