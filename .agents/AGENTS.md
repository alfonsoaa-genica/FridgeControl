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

---

## 🛠️ Plan B — Reemplazo de Controlador Kide KP-100 (Cava de Conservación #8)

* **Documentación Técnica:** [PLAN_B_REEMPLAZO_KP100_CAVA8.md](../doc/PLAN_B_REEMPLAZO_KP100_CAVA8.md), [SOPORTE_HARDWARE_ESS3A22.md](../doc/SOPORTE_HARDWARE_ESS3A22.md) y diagrama oficial [ESS3A22_Pinout.jpg](../doc/ESS3A22_Pinout.jpg).
* **Motivo:** Falla irreversible de la tarjeta de control `T-490-0` (COLD-PAK 100 / Kide KP-100, descontinuada); se reemplaza todo el conjunto por un controlador autónomo basado en **ESP32-S3** dentro de la caja existente del KP-100.
* **Hardware Oficial Seleccionado:**
  * **Controlador:** **Eletechsup ESS3A22** (ESP32-S3 44 pines, `7–30 VDC`, 6 relés `NO/COM` en `IO38/39/40/41/42/2`, 8 DI NPN vía `74HC165` en `IO15/16/17`, 9 GPIOs libres en `J5/J6` con `5V/3.3V/GND`).
  * **Sensores de Temperatura:** **2× módulos MAX31865 (SPI)** para Pt100 de 3 hilos (`SCK=IO12`, `MOSI=IO11`, `MISO=IO13`, `CS1=IO14`, `CS2=IO18`).
  * **HMI Local:** **LCD I2C** (`SDA=IO48`, `SCL=IO19`) + **Encoder rotativo** (`CLK=IN1`, `DT=IN2`, `SW=IN3` como `ENTER`) leído vía `74HC165` a 1 kHz con tabla de cuadratura de 16 estados hacia la librería **`LCDMenu`**.
  * **Comunicación hacia `FridgeControl`:** Interfaz **Waveshare TTL ↔ RS-422** (`TX=IO45`, `RX=IO20`) emulando **Kide KP-100** por Modbus RTU (`9600 8N1`: `30001/30002`, `40101/40102`, Coils `00001..00003`).
  * **Control de Proceso:** Control proporcional por tiempo (ON/OFF con $T_c$ y $T_{\min}$) sobre **2 solenoides Danfoss 2" Normalmente Abiertas (NA)** en paralelo (`INLET/OUTLET`) vía relé de interposición DIN + supresor RC/MOV, más comando de ventiladores de difusores y lectura de falla térmica (`IN5`).

---

## 🔍 Módulo Sniffer Pasivo RS-485 (`KP-100` ↔ `T-490-0` — Cava #8)

* **Contexto Operativo:** La tarjeta controladora original **`T-490-0`** (`H00-01`, firmware `CONTROL V3.2 "688F"`) de la Cava #8 fue **reparada y puesta en servicio** por el Ing. Alfonso Aguirre (se mantiene el Plan B en `ESS3A22` como contingencia). Para diagnóstico preventivo ante futuras fallas de comunicación interna y para levantar el protocolo de operaciones frecuentes (cambio de setpoint, etc.), se integró un **Sniffer Pasivo RS-485** en `FridgeControl`.
* **Puerto Físico y Seguridad Cero TX:** Opera sobre **Puerto 1 RS-485 (`UART1`)** conectado en paralelo a `25 (Tr+) / 26 (Tr-)` (`9600 bps 8N1`, punto a punto `ID 1`). Al activarse (`ModbusEngine::setSnifferMode`), fuerza `DE/RE = LOW` y suspende todo sondeo/escritura hacia `FridgeIO`, garantizando **cero transmisión** sobre el bus interno del KP-100.
* **Delimitación y Streaming:** Agrupa bytes en tramas por silencio entre tramas (`interFrameGapMs`, por defecto `5 ms`) y transmite en vivo por WebSocket **`/ws/rs485-sniffer`** (`SNIFFER_FRAME` con `seq`, `ts`, `delta_ms`, `len`, `hex`, `bytes[]`, `overflow`).
* **Control REST (Admin):** `GET /rest/sniffer/status`, `POST /rest/sniffer/config` (`enabled`, `baud`, `gap_ms`), `POST /rest/sniffer/reset`.
* **Interfaz Web (`Kp100SnifferPage.tsx`):** Accesible en `/project/sniffer` (solo Admin). Incluye tabla cronológica en vivo, resaltado **Byte Diff** (comparando contra la trama anterior de igual longitud), filtro **"Solo cambios"**, filtro por longitud, **Congelar**, **Auto-scroll** y exportación a `.json` / `.csv`.



