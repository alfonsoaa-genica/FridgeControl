# Contexto del Proyecto FridgeControl (Reglas del Agente)

Este archivo define las reglas de comportamiento, la arquitectura técnica y las pautas operativas del proyecto **FridgeControl** para que cualquier futuro agente de IA opere con fidelidad a las decisiones de ingeniería de su creador.

---

## 🎖️ Liderazgo, Autoría y Dirección del Proyecto

* **Autor de la Idea y Creador:** **Ing. Alfonso Aguirre** (Gerente de Tecnología Operacional — GENICA).
* **Desarrollador Principal y Arquitecto del Sistema:** **Ing. Alfonso Aguirre**.
* **Rol del Asistente / Agente de IA:** Asistente técnico de co-programación, análisis y soporte documental bajo la dirección, diseño y supervisión exclusiva del Ing. Alfonso Aguirre.

---

## 📌 Naturaleza y Arquitectura del Sistema

* **Propósito:** Supervisión y monitoreo de cavas refrigeradas (Planta DALVI) y nodos satélite `FridgeIO` sobre **ESP32-S3** (`waveshare_esp32s3_relay_6ch`, RS-485 aislado hacia controladores **Kidematic 970** y satélites).
* **Naturaleza de las Cavas:** Cavas enfriadas por **agua helada** (sin ciclo de deshielo).
* **Sondas de Respaldo (`FridgeIO`):** Valores centinela fuera de rango (`-999.0 °C`, `<= -120` o `>= 150`) indican sonda no instalada (**"Sensor no presente"**).

---

## 🌐 Integración MQTT con Nexus (Vía Mosquitto)

* **Broker:** Eclipse Mosquitto de Nexus (`192.168.10.187:1883` en SANDBOX LAN), usuario `fridgecontrol_pub`.
* **Tópico base:** `genica/dalvi/cavas`
  * Publicación: `maestro/status`, `maestro/telemetria`, `cavas/{cava_id}/telemetria`, `nodos/{node_id}/telemetria`.
  * Suscripción de comandos: `cavas/+/cmd/setpoint` (`{"cava":"C3","temp_sp":10.0}` / `{"cava":"C4","hr_sp":85.0}`).
* **Nota Operativa de Banco vs Planta:** `FridgeMqttService::onMqttMessage` encola escrituras Modbus RTU (`queueWriteSetpointTemp` / `queueWriteSetpointHR`) hacia los controladores Kidematic 970 en RS-485; en pruebas de banco sin esclavos RS-485 conectados (`2 Fuera de línea`), el setpoint en telemetría no cambia hasta que el controlador físico responda.

---

## 🔐 Autenticación en Interfaz Web Embebida (`WWWData.h`)

* Las peticiones autenticadas desde `interface/src/project/api/cavas.ts` (como `setCavaSetpoint` hacia `/rest/setpoint`) **deben usar la instancia `AXIOS`** de `src/api/endpoints.ts` (`AXIOS.post('/setpoint', ...)`), la cual inyecta `Authorization: Bearer <access_token>`, evitando errores `403` cuando el usuario `admin` ya inició sesión.
* Tras modificar `interface/`, ejecutar `npm run build` (actualiza `lib/framework/WWWData.h` en PROGMEM) y luego `pio run -e waveshare_esp32s3_relay_6ch` para generar el `firmware.bin` OTA.

