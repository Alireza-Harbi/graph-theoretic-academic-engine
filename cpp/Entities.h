#ifndef GAME_ENTITIES_H
#define GAME_ENTITIES_H

#include <map>
#include <string>
#include <vector>

struct Course {
    std::string course_name;
    std::string course_id;
    std::string class_section;
    int number_of_students;
    float class_average;
    std::string class_time_schedule;
    std::string prerequisite_formula;
    std::vector<std::string> prerequisite_edges;
    std::vector<std::string> enrolled_students;
};

struct Student {
    std::string student_name;
    std::string student_id;
    std::string activities;
    float midterm_score;
    float final_score;
    float average_score;
    std::map<std::string, double> grades;
    std::vector<std::string> enrolled_courses;
    std::vector<std::string> passed_courses;
};

#endif
