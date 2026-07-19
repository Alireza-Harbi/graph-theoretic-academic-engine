#ifndef GAME_ROOM_COUNTER_H
#define GAME_ROOM_COUNTER_H

#include <vector>

#include "Entities.h"

class RoomCounter final {
public:
    [[nodiscard]] static int minimumRoomsNeeded(
        const std::vector<Course>& courses);
};

#endif
