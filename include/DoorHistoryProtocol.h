#pragma once

#include <stddef.h>
#include <stdint.h>

namespace DoorHistoryProtocol {
constexpr uint16_t magic = 0xD501;
constexpr uint8_t capacity = 12;
constexpr uint8_t words = 55;

inline bool valid(const uint16_t* data, size_t length) {
    if (!data || length != words || data[0] != magic || data[6] > capacity) return false;
    const uint16_t count = data[6];
    if (count && data[7 + (count - 1) * 4] != data[5]) return false;
    for (uint8_t i = 0; i < count; i++) {
        const uint16_t kind = data[10 + i * 4];
        const uint8_t channel = kind >> 8;
        const uint8_t type = kind & 0xFF;
        if (channel > 1 || type < 1 || type > 4) return false;
        if (i && static_cast<uint16_t>(data[7 + (i - 1) * 4] + 1) != data[7 + i * 4]) {
            return false;
        }
    }
    return true;
}

inline bool completeSince(const uint16_t* data, uint16_t lastSequence) {
    return static_cast<uint16_t>(data[5] - lastSequence) <= data[6];
}
}
