#include "DoorHistoryService.h"
#include "FridgeSettingsService.h"
#include "ModbusEngine.h"
#include "DoorHistoryProtocol.h"
#include <ArduinoJson.h>
#include <sys/time.h>

namespace {
constexpr size_t SEGMENT_SIZE = 32768;
constexpr uint32_t CHECKPOINT_MS = 120000;
constexpr uint32_t STALE_MS = 20000;
constexpr uint64_t MIN_UTC_MS = 1577836800000ULL;
constexpr uint8_t UNKNOWN = 0;
constexpr uint8_t DOOR_CLOSED = 1;
constexpr uint8_t OPEN = 2;
constexpr uint8_t WARNING = 3;
constexpr uint8_t ATTENTION = 4;

uint32_t pair(uint16_t high, uint16_t low) {
    return (static_cast<uint32_t>(high) << 16) | low;
}

const char* typeName(uint8_t type) {
    switch (type) {
        case UNKNOWN: return "unknown";
        case DOOR_CLOSED: return "closed";
        case OPEN: return "open";
        case WARNING: return "warning";
        case ATTENTION: return "attention";
        default: return nullptr;
    }
}
}

DoorHistoryService doorHistory;

uint64_t DoorHistoryService::utcNowMs() {
    timeval tv;
    gettimeofday(&tv, nullptr);
    if (tv.tv_sec < 1577836800) return 0;
    return static_cast<uint64_t>(tv.tv_sec) * 1000 + tv.tv_usec / 1000;
}

void DoorHistoryService::begin(fs::FS* fs) {
    _fs = fs;
    _lock = xSemaphoreCreateMutex();
    if (!_fs || !_lock || (!_fs->exists("/door") && !_fs->mkdir("/door"))) {
        _storageError = true;
        log_e("[DOOR] No se pudo inicializar el historial de puertas");
    }
}

DoorHistoryService::Node* DoorHistoryService::find(uint8_t id) {
    Node* empty = nullptr;
    for (Node& node : _nodes) {
        if (node.id == id) return &node;
        if ((!node.id || (!node.active && !modbusEngine.getSignalingNodeById(node.id))) && !empty) {
            empty = &node;
        }
    }
    if (empty) {
        *empty = Node{};
        empty->id = id;
    }
    return empty;
}

bool DoorHistoryService::path(char* out, size_t size, const char* cava, bool previous) {
    if (!cava || !*cava) return false;
    size_t pos = snprintf(out, size, "/door/");
    for (const unsigned char* p = reinterpret_cast<const unsigned char*>(cava); *p; ++p) {
        if (pos + 2 >= size) return false;
        pos += snprintf(out + pos, size - pos, "%02X", *p);
    }
    return snprintf(out + pos, size - pos, previous ? ".old" : ".ndjson") < size - pos;
}

bool DoorHistoryService::lastTimestamp(const char* cava, uint64_t& utcMs) {
    char name[32];
    if (!path(name, sizeof(name), cava, false)) return false;
    if (!_fs->exists(name)) {
        if (!path(name, sizeof(name), cava, true) || !_fs->exists(name)) return false;
    }
    File file = _fs->open(name, "r");
    if (!file || !file.size()) {
        _storageError = true;
        log_e("[DOOR] Historial inválido o ilegible: %s", name);
        return false;
    }
    const size_t size = file.size();
    const size_t length = min(size, static_cast<size_t>(128));
    char tail[129];
    if (!file.seek(size - length) || file.readBytes(tail, length) != length) {
        _storageError = true;
        log_e("[DOOR] Error leyendo historial: %s", name);
        return false;
    }
    tail[length] = '\0';
    if (tail[length - 1] != '\n') {
        _storageError = true;
        log_e("[DOOR] Historial truncado: %s", name);
        return false;
    }
    tail[length - 1] = '\0';
    const char* line = strrchr(tail, '\n');
    if (!line && size > length) {
        _storageError = true;
        log_e("[DOOR] Evento demasiado largo: %s", name);
        return false;
    }
    JsonDocument doc;
    const DeserializationError error = deserializeJson(doc, line ? line + 1 : tail);
    if (error || !doc["ts"].is<uint64_t>() || !doc["type"].is<const char*>()) {
        _storageError = true;
        log_e("[DOOR] Evento inválido: %s", name);
        return false;
    }
    utcMs = doc["ts"].as<uint64_t>();
    return true;
}

bool DoorHistoryService::append(const char* cava, uint64_t utcMs, uint8_t type) {
    if (!*cava) return true;
    const char* eventType = typeName(type);
    if (_storageError || utcMs < MIN_UTC_MS || !eventType) return false;
    char name[32], old[32];
    if (!path(name, sizeof(name), cava, false) || !path(old, sizeof(old), cava, true)) {
        _storageError = true;
        log_e("[DOOR] Identificador de cava inválido");
        return false;
    }
    uint64_t last = 0;
    if (lastTimestamp(cava, last) && utcMs < last) {
        if (last - utcMs > 2000) {
            log_e("[DOOR] Reloj anterior al último evento de %s", cava);
            return false;
        }
        utcMs = last;
    }
    if (_storageError) return false;
    char record[96];
    const int recordLength = snprintf(record, sizeof(record),
                                      "{\"ts\":%llu,\"type\":\"%s\"}\n",
                                      static_cast<unsigned long long>(utcMs), eventType);
    if (recordLength <= 0 || static_cast<size_t>(recordLength) >= sizeof(record)) {
        _storageError = true;
        log_e("[DOOR] No se pudo serializar el evento");
        return false;
    }
    if (_fs->exists(name)) {
        File current = _fs->open(name, "r");
        if (!current) {
            _storageError = true;
            log_e("[DOOR] No se pudo abrir %s", name);
            return false;
        }
        size_t length = current.size();
        current.close();
        if (length + static_cast<size_t>(recordLength) > SEGMENT_SIZE) {
            if ((_fs->exists(old) && !_fs->remove(old)) || !_fs->rename(name, old)) {
                _storageError = true;
                log_e("[DOOR] No se pudo rotar %s", name);
                return false;
            }
        }
    }
    File file = _fs->open(name, "a");
    if (!file || file.write(reinterpret_cast<const uint8_t*>(record), recordLength) != static_cast<size_t>(recordLength)) {
        _storageError = true;
        log_e("[DOOR] No se pudo guardar evento de %s", cava);
        return false;
    }
    file.close();
    return true;
}

void DoorHistoryService::markUnavailable(Node& node) {
    if (!node.active) return;
    for (const auto& cava : node.cava) {
        if (*cava) append(cava, node.lastUtcMs, UNKNOWN);
    }
    node.active = false;
}

void DoorHistoryService::unavailable(SignalingNode& signaling) {
    if (!_lock || xSemaphoreTake(_lock, pdMS_TO_TICKS(100)) != pdTRUE) {
        log_e("[DOOR] No se pudo bloquear el historial");
        return;
    }
    Node* node = find(signaling.modbus_id);
    if (node) markUnavailable(*node);
    xSemaphoreGive(_lock);
}

void DoorHistoryService::tick() {
    if (!_lock || xSemaphoreTake(_lock, pdMS_TO_TICKS(100)) != pdTRUE) return;
    const uint32_t now = millis();
    for (Node& node : _nodes) {
        if (node.active && now - node.lastMs > STALE_MS) markUnavailable(node);
    }
    xSemaphoreGive(_lock);
}

void DoorHistoryService::poll(ModbusMaster& slave, SignalingNode& signaling, uint8_t result) {
    if (result != slave.ku8MBSuccess) {
        unavailable(signaling);
        return;
    }
    uint16_t words[DoorHistoryProtocol::words];
    for (uint8_t i = 0; i < DoorHistoryProtocol::words; i++) words[i] = slave.getResponseBuffer(i);
    const uint32_t nowMs = millis();
    const uint64_t nowUtc = utcNowMs();
    const uint32_t boot = pair(words[1], words[2]);
    const uint32_t uptime = pair(words[3], words[4]);
    const uint16_t latest = words[5];
    const uint16_t count = words[6];
    if (nowUtc == 0 || !DoorHistoryProtocol::valid(words, DoorHistoryProtocol::words)) {
        unavailable(signaling);
        return;
    }
    if (!_lock || xSemaphoreTake(_lock, pdMS_TO_TICKS(100)) != pdTRUE) {
        log_e("[DOOR] No se pudo bloquear el historial");
        return;
    }
    Node* node = find(signaling.modbus_id);
    if (!node || _storageError) {
        log_e("[DOOR] Sin capacidad o almacenamiento para el nodo %u", signaling.modbus_id);
        xSemaphoreGive(_lock);
        return;
    }

    const char* configured[2] = {signaling.cava_a_id, signaling.cava_b_id};
    const char* mappings[2] = {"", ""};
    for (uint8_t channel = 0; channel < 2; channel++) {
        CavaState* cava = modbusEngine.getCavaById(configured[channel]);
        if (cava && cava->signaling_node_id == signaling.modbus_id &&
            cava->signaling_channel == (channel == 0 ? 'A' : 'B')) {
            mappings[channel] = configured[channel];
        }
    }
    bool changed = strcmp(node->cava[0], mappings[0]) || strcmp(node->cava[1], mappings[1]);
    const uint16_t delta = static_cast<uint16_t>(latest - node->sequence);
    const int64_t wallElapsed = static_cast<int64_t>(nowUtc) - static_cast<int64_t>(node->lastUtcMs);
    const uint32_t monoElapsed = nowMs - node->lastMs;
    const bool clockJump = node->active &&
        (wallElapsed < 0 || wallElapsed - static_cast<int64_t>(monoElapsed) > 2000 ||
         static_cast<int64_t>(monoElapsed) - wallElapsed > 2000);
    if (node->active && (changed || boot != node->boot ||
                         !DoorHistoryProtocol::completeSince(words, node->sequence) || clockJump)) {
        markUnavailable(*node);
    }

    if (!node->active) {
        bool closed[2] = {signaling.door_closed_a, signaling.door_closed_b};
        for (uint8_t i = 0; i < count; i++) {
            const uint16_t kind = words[7 + i * 4 + 3];
            const uint8_t channel = kind >> 8;
            const uint8_t type = kind & 0xFF;
            if (channel < 2 && (type == DOOR_CLOSED || type == OPEN)) closed[channel] = type == DOOR_CLOSED;
        }
        for (uint8_t channel = 0; channel < 2; channel++) {
            strlcpy(node->cava[channel], mappings[channel], sizeof(node->cava[channel]));
        }
        for (uint8_t channel = 0; channel < 2; channel++) {
            uint64_t last;
            if (*node->cava[channel] && lastTimestamp(node->cava[channel], last) &&
                nowUtc + 2000 < last) {
                node->clockError = true;
                log_e("[DOOR] Reloj anterior al historial de %s", node->cava[channel]);
                xSemaphoreGive(_lock);
                return;
            }
        }
        if (_storageError) {
            xSemaphoreGive(_lock);
            return;
        }
        for (uint8_t channel = 0; channel < 2; channel++) {
            node->closed[channel] = closed[channel];
            if (*node->cava[channel]) {
                uint64_t last;
                if (lastTimestamp(node->cava[channel], last) &&
                    !append(node->cava[channel], last, UNKNOWN)) {
                    xSemaphoreGive(_lock);
                    return;
                }
                if (!append(node->cava[channel], nowUtc, closed[channel] ? DOOR_CLOSED : OPEN)) {
                    xSemaphoreGive(_lock);
                    return;
                }
            }
        }
        node->checkpointMs = nowMs;
    } else {
        for (uint8_t i = 0; i < count; i++) {
            const uint16_t sequence = words[7 + i * 4];
            const uint16_t distance = static_cast<uint16_t>(sequence - node->sequence);
            if (!distance || distance > delta) continue;
            const uint32_t eventMs = pair(words[8 + i * 4], words[9 + i * 4]);
            const uint16_t kind = words[10 + i * 4];
            const uint8_t channel = kind >> 8;
            const uint8_t type = kind & 0xFF;
            const uint32_t age = uptime - eventMs;
            if (channel >= 2 || type < DOOR_CLOSED || type > ATTENTION || age > monoElapsed + 2000 || nowUtc < age) {
                markUnavailable(*node);
                xSemaphoreGive(_lock);
                return;
            }
            if (!append(node->cava[channel], nowUtc - age, type)) {
                node->clockError = !_storageError;
                markUnavailable(*node);
                xSemaphoreGive(_lock);
                return;
            }
            if (type == DOOR_CLOSED || type == OPEN) node->closed[channel] = type == DOOR_CLOSED;
        }
        if (nowMs - node->checkpointMs >= CHECKPOINT_MS) {
            for (uint8_t channel = 0; channel < 2; channel++) {
                if (!append(node->cava[channel], nowUtc, node->closed[channel] ? DOOR_CLOSED : OPEN)) {
                    node->clockError = !_storageError;
                    markUnavailable(*node);
                    xSemaphoreGive(_lock);
                    return;
                }
            }
            node->checkpointMs = nowMs;
        }
    }
    node->active = true;
    node->clockError = false;
    node->boot = boot;
    node->sequence = latest;
    node->lastMs = nowMs;
    node->lastUtcMs = nowUtc;
    xSemaphoreGive(_lock);
}

void DoorHistoryService::registerEndpoints(AsyncWebServer* server, FridgeSettingsService* settings) {
    server->on("/rest/door-history", HTTP_GET, [this, settings](AsyncWebServerRequest* request) {
        if (!request->hasParam("cava") || !request->hasParam("part")) {
            request->send(400, "text/plain", "Faltan cava o part");
            return;
        }
        const String cava = request->getParam("cava")->value();
        const String part = request->getParam("part")->value();
        if (!settings->getCavaById(cava.c_str()) || (part != "old" && part != "current")) {
            request->send(404, "text/plain", "Cava o segmento no encontrado");
            return;
        }
        if (!_lock || xSemaphoreTake(_lock, pdMS_TO_TICKS(2000)) != pdTRUE) {
            request->send(503, "text/plain", "Historial ocupado");
            return;
        }
        char name[32];
        if (_storageError || !path(name, sizeof(name), cava.c_str(), part == "old")) {
            xSemaphoreGive(_lock);
            request->send(503, "text/plain", "Error de almacenamiento del historial");
            return;
        }
        AsyncResponseStream* response = request->beginResponseStream("application/x-ndjson");
        response->addHeader("Cache-Control", "no-store");
        if (_fs->exists(name)) {
            File file = _fs->open(name, "r");
            if (!file || file.size() > SEGMENT_SIZE) {
                delete response;
                xSemaphoreGive(_lock);
                request->send(500, "text/plain", "Historial ilegible");
                return;
            }
            uint8_t buffer[256];
            while (file.available()) {
                size_t n = file.read(buffer, sizeof(buffer));
                if (!n || response->write(buffer, n) != n) {
                    delete response;
                    xSemaphoreGive(_lock);
                    request->send(500, "text/plain", "Error leyendo historial");
                    return;
                }
            }
        }
        xSemaphoreGive(_lock);
        request->send(response);
    });

    server->on("/rest/door-history/status", HTTP_GET, [this, settings](AsyncWebServerRequest* request) {
        if (!request->hasParam("cava")) {
            request->send(400, "application/json", "{\"error\":\"Falta cava\"}");
            return;
        }
        const String cava = request->getParam("cava")->value();
        if (!settings->getCavaById(cava.c_str())) {
            request->send(404, "application/json", "{\"error\":\"Cava no encontrada\"}");
            return;
        }
        if (!_lock || xSemaphoreTake(_lock, pdMS_TO_TICKS(2000)) != pdTRUE) {
            request->send(503, "application/json", "{\"error\":\"Historial ocupado\"}");
            return;
        }
        const uint64_t now = utcNowMs();
        if (!now || _storageError) {
            xSemaphoreGive(_lock);
            request->send(503, "application/json", "{\"error\":\"Reloj no disponible o error de almacenamiento\"}");
            return;
        }
        bool live = false, closed = false, clockError = false;
        for (const Node& node : _nodes) {
            for (uint8_t channel = 0; channel < 2; channel++) {
                if (node.clockError && cava == node.cava[channel]) clockError = true;
                if (node.active && millis() - node.lastMs <= STALE_MS &&
                    cava == node.cava[channel]) {
                    live = true;
                    closed = node.closed[channel];
                }
            }
            if (clockError) {
                xSemaphoreGive(_lock);
                request->send(503, "application/json", "{\"error\":\"Reloj anterior al historial de la cava\"}");
                return;
            }
        }
        JsonDocument doc;
        doc["now_ms"] = now;
        doc["live"] = live;
        if (live) doc["door_closed"] = closed;
        else doc["door_closed"] = nullptr;
        String output;
        serializeJson(doc, output);
        xSemaphoreGive(_lock);
        AsyncWebServerResponse* response = request->beginResponse(200, "application/json", output);
        response->addHeader("Cache-Control", "no-store");
        request->send(response);
    });
}
