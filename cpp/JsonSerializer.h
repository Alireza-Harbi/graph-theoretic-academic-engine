#ifndef GAME_JSON_SERIALIZER_H
#define GAME_JSON_SERIALIZER_H

#include <string>

#include "DataLoader.h"

namespace JsonSerializer {

std::string quote(const std::string& value);

[[nodiscard]] std::string exportFatJSON(const EngineData& data);

}

#endif
