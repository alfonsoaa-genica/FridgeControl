#pragma once

#include <Arduino.h>
#include <ESPFS.h>
#include <ESPAsyncWebServer.h>
#include <ModbusMaster.h>
#include <freertos/semphr.h>
#include "AppConfig.h"

class FridgeSettingsService;

class DoorHistoryService {
public:
    void begin(fs::FS* fs);
    void poll(ModbusMaster& slave, SignalingNode& node, uint8_t result);
    void unavailable(SignalingNode& node);
    void tick();
    void registerEndpoints(AsyncWebServer* server, FridgeSettingsService* settings);

private:
    struct Node {
        uint8_t id = 0;
        bool active = false;
        bool clockError = false;
        uint32_t boot = 0;
        uint16_t sequence = 0;
        uint32_t lastMs = 0;
        uint64_t lastUtcMs = 0;
        uint32_t checkpointMs = 0;
        bool closed[2] = {};
        char cava[2][8] = {};
    };

    fs::FS* _fs = nullptr;
    SemaphoreHandle_t _lock = nullptr;
    Node _nodes[MAX_SIGNALING_NODES];
    bool _storageError = false;

    Node* find(uint8_t id);
    bool append(const char* cava, uint64_t utcMs, uint8_t type);
    bool lastTimestamp(const char* cava, uint64_t& utcMs);
    void markUnavailable(Node& node);
    bool path(char* out, size_t size, const char* cava, bool previous);
    static uint64_t utcNowMs();
};

extern DoorHistoryService doorHistory;
