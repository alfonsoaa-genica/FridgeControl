#pragma once

#include <stdint.h>

class DoorEvents {
public:
    static constexpr uint8_t capacity = 12;
    enum Type : uint8_t {
        closed = 1,
        open = 2,
        warning = 3,
        attention = 4
    };

    struct Event {
        uint16_t sequence;
        uint32_t uptimeMs;
        uint8_t channel;
        Type type;
    };

    void update(uint8_t channel, bool doorClosed, bool ackPressed,
                bool warningActive, uint32_t now) {
        Channel& state = channels[channel];
        if (!state.initialized || state.closed != doorClosed) {
            state.initialized = true;
            state.closed = doorClosed;
            state.warned = false;
            state.attended = false;
            append(channel, doorClosed ? closed : open, now);
        }
        if (!doorClosed && warningActive && !state.warned) {
            state.warned = true;
            append(channel, warning, now);
        }
        if (state.warned && !state.attended && ackPressed && !state.ackPressed) {
            state.attended = true;
            append(channel, attention, now);
        }
        state.ackPressed = ackPressed;
    }

    uint16_t latestSequence() const { return latest; }
    uint8_t size() const { return count; }
    const Event& at(uint8_t index) const {
        return events[(head + capacity - count + index) % capacity];
    }

private:
    struct Channel {
        bool initialized = false;
        bool closed = false;
        bool warned = false;
        bool attended = false;
        bool ackPressed = false;
    };

    void append(uint8_t channel, Type type, uint32_t now) {
        latest++;
        events[head] = {latest, now, channel, type};
        head = (head + 1) % capacity;
        if (count < capacity) count++;
    }

    Channel channels[2];
    Event events[capacity] = {};
    uint16_t latest = 0;
    uint8_t head = 0;
    uint8_t count = 0;
};
