# Documento de Soporte de Hardware — Eletechsup ESS3A22 (ESP32-S3)

**Proyecto:** FridgeControl — Plan B Reemplazo Controlador Kide KP-100 (Cava #8)  
**Planta:** GENICA — Planta DALVI  
**Autor y Arquitecto del Sistema:** Ing. Alfonso Aguirre (Gerente de Tecnología Operacional — GENICA)  
**Fecha:** Noviembre 2026  
**Documento Relacionado:** [PLAN_B_REEMPLAZO_KP100_CAVA8.md](./PLAN_B_REEMPLAZO_KP100_CAVA8.md)  
**Diagrama de Referencia:** [ESS3A22_Pinout.jpg](./ESS3A22_Pinout.jpg)

---

## 1. Descripción General

El **Eletechsup ESS3A22** es un controlador industrial programable y tarjeta de expansión multifunción en gabinete cerrado (montaje en pared o riel DIN) diseñado alrededor de un **módulo núcleo ESP32-S3 desmontable de 44 pines (28 mm de ancho)** (comúnmente ESP32-S3 N8R2 o equivalente `ESP32-S3-DevKitC-1`).

Combina entradas analógicas industriales (`0/4–20 mA` y `0–5/10 V`), 8 entradas digitales optoacopladas NPN vía registro de desplazamiento **74HC165**, 6 salidas a relé (`NO/COM`), 4 salidas MOSFET optoacopladas de 3 A, bus **RS-485** y **9 pines de expansión libres** (con salidas de alimentación `5V`, `3.3V` y `GND` en bornera) sobre terminales enchufables de paso **3.81 mm**.

---

## 2. Especificaciones Técnicas Verificadas

| Parámetro | Especificación |
| :--- | :--- |
| **Fabricante / Modelo** | Eletechsup — **ESS3A22** |
| **Microcontrolador Base** | Zócalo para tarjeta **ESP32-S3 de 44 pines (28 mm de ancho)** (Dual-Core Xtensa LX7, Wi-Fi 2.4 GHz + BLE) |
| **Tensión de Alimentación** | **7 VDC a 30 VDC** en bornera `J1` (`VIN` / `GND`; recomendado en tablero industrial: **24 VDC**) |
| **Consumo de Corriente** | ~25 mA en reposo · ~55 mA con 1 relé activo · ~215 mA con los 6 relés activos |
| **Salidas de Alimentación Auxiliar** | Bornera `J5` entrega **`5V`**, **`3.3V`** y **`GND`** regulados para periféricos externos |
| **Borneras de Conexión** | Borneras de tornillo enchufables, paso **3.81 mm** |
| **Dimensiones de Carcasa** | **150 mm × 132 mm × 40 mm** (gabinete plástico cerrado) |
| **Peso Aproximado** | ~297 g |
| **Entorno de Programación** | Arduino IDE / PlatformIO (`esp32-s3-devkitc-1`) / ESP-IDF / MicroPython / ESPHome |

---

## 3. Mapa Oficial de Pines y Borneras (`ESS3A22_Pinout.jpg`)

Información extraída directamente del diagrama de fábrica [ESS3A22_Pinout.jpg](./ESS3A22_Pinout.jpg):

| Bloque / Puerto `ESS3A22` | Pines `ESP32-S3` | Bornera y Serigrafía en PCB | Notas de Arquitectura |
| :--- | :--- | :--- | :--- |
| **CH1–CH6 (6× Relé 10 A)** | **`IO38 / IO39 / IO40 / IO41 / IO42 / IO2`** | `H1`: `NO1/COM1`, `NO2/COM2`, `NO3/COM3` · `H2`: `NO4/COM4`, `NO5/COM5`, `NO6/COM6` | Control directo por GPIO. Contactos **SPST-NO** (`NO` + `COM` en bornera). Bobinas internas `5V_RELAY1..6`. |
| **IN1–IN8 (8× DI NPN)** | **`74HC165` → `IO15 / IO16 / IO17`** | `H3`: `IN8, IN7, IN6, IN5, IN4, IN3, IN2, IN1, GND` | 8 optoacopladores (`OPT1..OPT8`) leídos en serie por registro de desplazamiento **`74HC165`** (`U6`) usando 3 GPIOs (`PL / CP / Q7`). |
| **MO1–MO4 (4× MOS 3 A)** | **`IO37 / IO36 / IO35 / IO0`** | `J2`: `M_VCC, M_GND, M_O4, M_O3, M_O2, M_O1` | Aislados con optoacopladores (`OPT9..OPT12`) y MOSFETs (`Q1..Q4`). *(Nota: `MO4` usa `IO0`, pin BOOT).* |
| **Ii1–Ii4 (4× AI 0/4–20 mA)** | **`IO4 / IO5 / IO6 / IO7`** | `J4`: `GND, II4, II3, II2, II1` | Canales ADC1 nativos del ESP32-S3. |
| **Vi1–Vi4 (4× AI 0–5/10 V)** | **`IO8 / IO3 / IO9 / IO10`** | `J3`: `GND, VI4, VI3, VI2, VI1` | Canales ADC1 del ESP32-S3. *(Nota: `Vi2` comparte `IO3` con RS-485).* |
| **Free Port (9× IO Libres)** | **`IO18 / IO45 / IO48 / IO20 / IO19 / IO11 / IO12 / IO13 / IO14`** | `J5`: `5V, 3.3V, GND, IO18, IO45, IO48` · `J6`: `IO20, IO19, IO11, IO12, IO13, IO14` | Incluye `5V`, `3.3V` y `GND` en `J5`. `IO11..IO14` corresponden al bus **FSPI (SPI2)** nativo del ESP32-S3. |
| **RS485 Port** | **`IO1 / IO3 / IO21`** | `J1`: `B-, A+, GND, VIN` | Transceptor RS-485 integrado. Comparte `IO21` con `LED1` y `IO3` con `Vi2`. |
| **KEY (Botón de Usuario)** | **`IO47`** | Pulsador `KEY` en placa | Entrada de usuario en placa. |
| **LED (Indicador de Estado)** | **`IO21`** | `LED1` en placa | Compartido con el bloque RS-485 (`IO21`). |

---

## 4. Asignación Propuesta de Pines para el Proyecto Cava #8 (Plan B)

### 4.1 Salidas a Relé (`H1` / `H2`)
| Canal | GPIO | Bornera | Carga en Cava #8 |
| :---: | :---: | :---: | :--- |
| **CH1** | `IO38` | `NO1 / COM1` (`H1`) | **Solenoides Danfoss 2" NA (INLET + OUTLET)** vía relé de interposición DIN + supresor RC/MOV |
| **CH2** | `IO39` | `NO2 / COM2` (`H1`) | **Ventiladores de Difusores** (pilota arrancadores existentes) |
| **CH3** | `IO40` | `NO3 / COM3` (`H1`) | **Relé Alarma / OK** (lógica fail-safe) |
| **CH4..CH6** | `IO41 / IO42 / IO2` | `H2` | Reserva *(o usar `CH2` para OUTLET si se separan las 2 solenoides)* |

### 4.2 Entradas Digitales NPN vía `74HC165` (`H3` — `IO15 / IO16 / IO17`)
| Entrada | Bornera `H3` | Función en Cava #8 |
| :---: | :---: | :--- |
| **IN1** | `IN1` | Encoder Rotativo **`CLK` (Fase A)** |
| **IN2** | `IN2` | Encoder Rotativo **`DT` (Fase B)** |
| **IN3** | `IN3` | Encoder Rotativo **`SW` (`ENTER` en `LCDMenu`)** |
| **IN4** | `IN4` | *(Opcional)* Pulsador `ESC` / `ON-OFF` |
| **IN5** | `IN5` | **Falla Térmica (`AVE`)** de arrancadores de ventiladores |
| **IN6** | `IN6` | *(Opcional)* Contacto de puerta o habilitación remota |
| **IN7..IN8** | `IN7..IN8` | Reserva |

> **Nota técnica sobre el `74HC165`:** Como `IN1..IN8` se leen mediante el registro de desplazamiento `74HC165` (`IO15`, `IO16`, `IO17`), el firmware debe muestrear el `74HC165` periódicamente cada **1–2 ms** (500–1000 Hz) mediante un `hw_timer` o tarea dedicada en FreeRTOS para decodificar el giro del encoder sin pérdida de pasos y con antirrebote limpio. *(Queda pendiente confirmar en banco cuál de los tres pines `IO15/IO16/IO17` corresponde a `PL` [Load], `CP` [Clock] y `Q7` [Data]).*

### 4.3 Puertos Libres (`J5` y `J6` — 9 GPIOs + `5V` / `3.3V` / `GND`)
| Periférico | Señal | GPIO Asignado | Bornera | Justificación Técnica |
| :--- | :--- | :---: | :---: | :--- |
| **SPI (2× MAX31865 Pt100)** | `SPI_SCK` | **`IO12`** | `J6` | Pin `FSPI` nativo del ESP32-S3 |
| **SPI (2× MAX31865 Pt100)** | `SPI_MOSI` | **`IO11`** | `J6` | Pin `FSPI` nativo del ESP32-S3 |
| **SPI (2× MAX31865 Pt100)** | `SPI_MISO` | **`IO13`** | `J6` | Pin `FSPI` nativo del ESP32-S3 |
| **SPI (MAX31865 #1 — Amb)** | `SPI_CS1` | **`IO14`** | `J6` | Pin `FSPI CS` nativo |
| **SPI (MAX31865 #2 — Evap)** | `SPI_CS2` | **`IO18`** | `J5` | GPIO libre sin restricciones de arranque |
| **I2C (LCD Frontal)** | `I2C_SDA` | **`IO48`** | `J5` | Seguro para pull-up I2C a 3.3V |
| **I2C (LCD Frontal)** | `I2C_SCL` | **`IO19`** | `J6` | Seguro para pull-up I2C *(si se flashea por puerto UART/COM, no por USB-OTG nativo)* |
| **UART RS-422 (Waveshare)** | `RS422_TX` | **`IO45`** | `J5` | Salida TX del ESP32-S3 hacia entrada TXD del módulo Waveshare *(ver advertencia `IO45` abajo)* |
| **UART RS-422 (Waveshare)** | `RS422_RX` | **`IO20`** | `J6` | Entrada RX del ESP32-S3 desde salida RXD del módulo Waveshare |
| **Alimentación Periféricos** | `5V / 3.3V / GND` | — | `J5` | `5V` para LCD I2C · `3.3V` para 2× MAX31865 y Waveshare TTL↔RS-422 |

> **Alternativa Simplificada (con 2× Transmisores de Cabeza Pt100 → `4–20 mA` rango corto, ej. `-20 a +50 °C`):**
> * `Pt100 #1 (Ambiente)` → **`II1` (`IO4`)** y `Pt100 #2 (Retorno/Evap)` → **`II2` (`IO5`)** en bornera `J4` (lazo 24 VDC con detección de falla `< 3.5 mA`).
> * Al liberar los 5 pines SPI, se reasignan en `J6`: **`I2C_SDA = IO11`**, **`I2C_SCL = IO12`**, **`RS422_TX = IO13`**, **`RS422_RX = IO14`** — eliminando cualquier uso de `IO45` (`VDD_SPI`) e `IO19/IO20` (USB nativo).

---

## 5. Advertencias Críticas de Ingeniería (Verificadas sobre el Pinout Real)

1. **⚠️ Cuidado con `GPIO45` (Strapping `VDD_SPI` en ESP32-S3):**
   * En el ESP32-S3, `GPIO45` selecciona el voltaje de la memoria Flash interna durante el reset (`LOW` = 3.3V normal; `HIGH` = 1.8V, lo que **impide arrancar** la Flash de 3.3V).
   * Por esta razón **NO se debe conectar el bus I2C (con resistencias pull-up a 3.3V) ni una señal UART `RX` (que reposa en `HIGH`) a `GPIO45`**.
   * Al asignar `GPIO45` como salida `RS422_TX` (hacia la entrada de alta impedancia del módulo Waveshare, sin pull-up externo a 3.3V), el pin permanece en `LOW` durante el arranque. Verificar con multímetro al encender en banco.
2. **⚠️ `GPIO19` y `GPIO20` (USB OTG nativo del ESP32-S3):**
   * `IO19` (`USB_D-`) e `IO20` (`USB_D+`) pertenecen al periférico USB nativo del ESP32-S3. Si tu módulo ESP32-S3 de 44 pines tiene **dos puertos USB** (`UART` con puente CH340/CP2102 y `USB` nativo), flashea siempre por el puerto **`UART`** para usar `IO19` e `IO20` libremente sin conflictos.
3. **⚠️ Relés `CH1..CH6` son solo `NO / COM`:**
   * Las borneras `H1` y `H2` solo exponen contactos normalmente abiertos (`NO` y `COM`). Para cargas críticas y solenoides Danfoss 2" en paralelo se mantiene la recomendación de **relé de interposición en riel DIN** con supresor RC/MOV en paralelo a las bobinas.
4. **⚠️ Solapamiento en bloque RS-485 integrado (`IO1 / IO3 / IO21`):**
   * En el proyecto Cava #8 **no** se usa el RS-485 integrado (se usa la interfaz externa **Waveshare TTL ↔ RS-422** en `J5/J6`), por lo que no hay conflicto con `Vi2` (`IO3`) ni `LED1` (`IO21`).
5. **Seguridad en programación por USB:**
   * Desconectar toda tensión de potencia (`110/220 VAC`) de `H1/H2` antes de abrir la carcasa o conectar el cable USB al ESP32-S3.

---

## 6. Configuración Base PlatformIO

```ini
[env:ess3a22_cava8]
platform = espressif32
board = esp32-s3-devkitc-1
framework = arduino
monitor_speed = 115200
```

### Único dato pendiente en banco antes de compilar:
* Confirmar en prueba rápida (o en el `Demo.ino` de Eletechsup) el orden exacto de los 3 pines del **`74HC165`** (`IO15`, `IO16`, `IO17` → cuál es `SH/LD` [Latch], cuál es `CLK` y cuál es `QH` [Data]).
