#include "../include/DoorEvents.h"
#include <cassert>

int main() {
    DoorEvents events;
    events.update(0, true, false, false, 100);
    events.update(0, false, false, false, 200);
    events.update(0, false, false, true, 90200);
    events.update(0, false, true, true, 95000);
    events.update(0, false, false, true, 95100);
    events.update(0, false, true, true, 95200);
    events.update(0, true, false, false, 100000);
    assert(events.size() == 5);
    assert(events.at(0).type == DoorEvents::closed);
    assert(events.at(1).type == DoorEvents::open);
    assert(events.at(2).type == DoorEvents::warning);
    assert(events.at(3).type == DoorEvents::attention);
    assert(events.at(3).uptimeMs == 95000);
    assert(events.at(4).type == DoorEvents::closed);

    events.update(1, false, false, false, 100001);
    events.update(1, false, true, false, 100002);
    events.update(1, false, true, true, 190001);
    assert(events.at(events.size() - 1).type == DoorEvents::warning);
    events.update(1, false, false, true, 190002);
    events.update(1, false, true, true, 190003);
    assert(events.at(events.size() - 1).type == DoorEvents::attention);
    assert(events.at(events.size() - 1).channel == 1);
    events.update(1, true, false, false, 190004);
    events.update(1, false, false, false, 190005);
    events.update(1, false, false, true, 280005);
    events.update(1, false, true, true, 280006);
    assert(events.at(events.size() - 1).type == DoorEvents::attention);
    assert(events.at(events.size() - 1).uptimeMs == 280006);

    for (uint32_t i = 0; i < 20; i++) {
        events.update(0, i % 2 == 0, false, false, 200000 + i);
    }
    assert(events.size() == DoorEvents::capacity);
    for (uint8_t i = 1; i < events.size(); i++) {
        assert((uint16_t)(events.at(i - 1).sequence + 1) == events.at(i).sequence);
    }
}
