#include "../include/DoorHistoryProtocol.h"
#include <cassert>

int main() {
    uint16_t data[DoorHistoryProtocol::words] = {};
    data[0] = DoorHistoryProtocol::magic;
    assert(DoorHistoryProtocol::valid(data, DoorHistoryProtocol::words));
    data[5] = 0;
    data[6] = 2;
    data[7] = 65535;
    data[10] = 2;
    data[11] = 0;
    data[14] = 0x0104;
    assert(DoorHistoryProtocol::valid(data, DoorHistoryProtocol::words));
    assert(DoorHistoryProtocol::completeSince(data, 65534));
    assert(!DoorHistoryProtocol::completeSince(data, 65533));
    data[11] = 1;
    assert(!DoorHistoryProtocol::valid(data, DoorHistoryProtocol::words));
    data[11] = 0;
    data[14] = 0x0204;
    assert(!DoorHistoryProtocol::valid(data, DoorHistoryProtocol::words));
    data[14] = 0x0105;
    assert(!DoorHistoryProtocol::valid(data, DoorHistoryProtocol::words));
    data[6] = 13;
    assert(!DoorHistoryProtocol::valid(data, DoorHistoryProtocol::words));
}
