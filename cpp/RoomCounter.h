#ifndef GAME_ROOM_COUNTER_H
#define GAME_ROOM_COUNTER_H

#include <vector>

#include "Entities.h"

struct Meeting {
    int day;
    int start;
    int end;
    std::string raw;
};

class RoomCounter final {
public:
    static std::vector<Meeting> meetings(const Course& course);
    [[nodiscard]] static int minimumRoomsNeeded(
        const std::vector<Course>& courses);
};

#endif
