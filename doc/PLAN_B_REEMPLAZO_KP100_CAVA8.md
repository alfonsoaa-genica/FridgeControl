# Plan B — Reemplazo Integral de Controlador Kide KP-100 (Cava de Conservación #8)

**Proyecto:** FridgeControl — Red de Datos y Control de Cavas  
**Planta:** GENICA — Planta DALVI  
**Autor y Arquitecto del Sistema:** Ing. Alfonso Aguirre (Gerente de Tecnología Operacional — GENICA)  
**Fecha:** Noviembre 2026  
**Estado:** Diseño Técnico Documentado con Pinout Verificado (`ESS3A22_Pinout.jpg`) — Ver [SOPORTE_HARDWARE_ESS3A22.md](./SOPORTE_HARDWARE_ESS3A22.md)

---

## 1. Situación Actual y Diagnóstico

La **Cava de Conservación #8** opera con un sistema **Kide KP-100 / COLD-PAK 100** (fabricado por EFC S.A., 2004), conformado por dos módulos independientes:
1. **Mando Remoto (`T-486-1`):** Consola frontal con display LCD `16×2`, teclado, LEDs de estado, puerto de supervisión hacia PC/SCADA (bornes `27–30`, RS-485/RS-422) y puerto RS-485 interno (bornes `25–26`) hacia las tarjetas de control.
2. **Tarjeta de Control (`T-490-0`):** Módulo de campo encargado de leer las sondas **Pt100 de 3 hilos**, comandar los **ventiladores de los difusores** (a través de sus arrancadores y protectores térmicos) y regular la temperatura mediante **2 válvulas solenoide Danfoss de 2" Normalmente Abiertas (NA)** conectadas en paralelo (`INLET` / `OUTLET` del agua helada del FanCoil).

### Problema
La **tarjeta de control (`T-490-0`)** de la Cava #8 presenta falla irreversible y no existe repuesto comercial disponible debido a que el equipo está **descontinuado**.

### Descarte del Plan A (Emulación del bus interno `25–26`)
El enlace RS-485 interno entre el mando `T-486-1` y la tarjeta `T-490-0` (bornes `25–26`) utiliza un protocolo propietario sin especificación pública. Reconstruirlo mediante ingeniería inversa (*sniffing* en una cava operativa) resulta riesgoso, demanda tiempo no justificable y mantiene la dependencia de un mando frontal `T-486-1` igualmente obsoleto.

---

## 2. Solución Propuesta (Plan B)

Construir un **controlador autónomo propio basado en ESP32-S3** utilizando hardware industrial ya disponible en planta, montando la interfaz local (**LCD I2C + Encoder rotativo con pulsador** gestionado con la librería **LCDMenu**) dentro de la **carcasa existente del KP-100** para preservar la ergonomía del tablero y **emulando por Modbus RTU sobre RS-422** el perfil exacto del **Kide KP-100** hacia el maestro **FridgeControl** y **Nexus**.

```mermaid
flowchart LR
    subgraph CAMPO["Campo — Cava de Conservación #8"]
        PT1["Pt100 #1 (3 hilos)<br/>Temp. Ambiente"]
        PT2["Pt100 #2 (3 hilos)<br/>Temp. Retorno / Evap."]
        AVE["Contacto Aux.<br/>Falla Térmica Ventiladores"]
        VALV["2x Solenoide Danfoss 2&quot; NA<br/>(INLET / OUTLET en paralelo)"]
        VENT["Arrancadores<br/>Ventiladores Difusores"]
    end

    subgraph CTRL["Controlador Cava #8 (Eletechsup ESS3A22 — ESP32-S3)"]
        M1["MAX31865 #1 (SPI)"]
        M2["MAX31865 #2 (SPI)"]
        MCU["ESP32-S3<br/>Control Proporcional ON/OFF<br/>+ Esclavo Modbus KP-100"]
        RLY["Relés ESS3A22 +<br/>Relés de Interposición DIN"]
        HMI["Caja KP-100:<br/>LCD I2C + Encoder Rotativo<br/>(Librería LCDMenu)"]
        RS422["Waveshare<br/>TTL &lt;--&gt; RS-422"]
    end

    subgraph RED["Supervisión de Planta"]
        FC["FridgeControl Maestro<br/>(Bus RS-422 Cavas KIDE)"]
        NX["Plataforma Nexus<br/>(Dashboard + Tendencias)"]
    end

    PT1 --> M1 --> MCU
    PT2 --> M2 --> MCU
    AVE --> MCU
    HMI <--> MCU
    MCU --> RLY
    RLY --> VALV
    RLY --> VENT
    MCU <--> RS422 <--> FC --> NX
```

---

## 3. Arquitectura de Hardware y Asignación de Recursos

### 3.1 Lista de Componentes Base (Disponibles / Estándar)
| Componente | Modelo / Especificación | Función |
| :--- | :--- | :--- |
| **Controlador Industrial** | **Eletechsup ESS3A22** (ESP32-S3 44 pines, 7–30 VDC, 6 relés, 8 DI NPN, RS-485, 9 GPIOs libres) | Unidad central de procesamiento, entradas optoacopladas y salidas de control |
| **Acondicionadores RTD** | **2× Módulos MAX31865 (SPI)** para Pt100 de 3 hilos *(selección oficial — ADC interno 15 bits, ~0.03 °C, compensación 3 hilos y diagnóstico de falla en hardware)* | Lectura directa de alta precisión de Temp. Ambiente y Temp. Sonda 2, sin calibración de span analógico |
| **Interfaz de Comunicación** | **Waveshare TTL ↔ RS-422** (4 hilos Full-Duplex) | Conexión directa al bus RS-422 de cavas KIDE en `FridgeControl` |
| **HMI Local (Caja KP-100)** | **LCD I2C** (`16×2` o `20×4`) + **Encoder rotativo con pulsador (`CLK`, `DT`, `SW`)** (librería **LCDMenu**) | Visualización local y navegación/ajuste rápido de Setpoint y Banda Proporcional en sitio |
| **Etapa de Potencia** | **Relés de interposición en riel DIN** + supresores RC / MOV (AC) o diodo flyback (DC) | Aislamiento galvánico y protección contra transitorios inductivos de las 2 solenoides Danfoss 2" en paralelo |

### 3.2 Presupuesto de Pines de Expansión (`ESS3A22` — 9 GPIOs Libres en `J5` / `J6`)
El `ESS3A22` dispone de **9 pines IO libres de expansión** (`IO18, IO45, IO48` en `J5` junto a `5V / 3.3V / GND`, e `IO20, IO19, IO11, IO12, IO13, IO14` en `J6`), que cubren exactamente los tres buses periféricos requeridos:

| Bus / Periférico | Señales y GPIOs Asignados | Cantidad de Pines | Notas |
| :--- | :--- | :---: | :--- |
| **SPI (2× MAX31865)** | `SCK=IO12`, `MOSI=IO11`, `MISO=IO13`, `CS1=IO14`, `CS2=IO18` | **5** | Bus **FSPI (SPI2)** nativo del ESP32-S3 |
| **I2C (LCD Frontal)** | `SDA=IO48`, `SCL=IO19` | **2** | Dirección I2C típica `0x27` o `0x3F` (alimentado desde `5V` en `J5`) |
| **UART (RS-422 KIDE)** | `TX=IO45`, `RX=IO20` | **2** | RS-422 Full-Duplex (4 hilos, sin `DE/RE`). *Ver nota sobre `IO45` y `IO19/IO20` en [SOPORTE_HARDWARE_ESS3A22.md](./SOPORTE_HARDWARE_ESS3A22.md).* |
| **Total utilizado** | — | **9 de 9** | El puerto **RS-485** integrado (`IO1/IO3/IO21`) queda libre de reserva |

> **Ventaja con Opción A (Transmisores Pt100 → `4–20 mA` rango corto en `Ii1=IO4` / `Ii2=IO5`):** al prescindir de los 5 pines SPI del MAX31865, el **LCD I2C** se asigna a `IO11/IO12` y el **UART RS-422 (Waveshare)** a `IO13/IO14`, evitando por completo `IO45` (strapping `VDD_SPI`) e `IO19/IO20` (USB nativo), con 5 GPIOs libres de reserva y detección nativa de lazo abierto (`< 3.5 mA`). *(Nota de selección: especificar rango corto de refrigeración como `-20 a +50 °C` → error `0.2% FS = ±0.14 °C` y resolución `~0.021 °C/cuenta` en 12 bits; descartar rangos altos como `0–400 °C`).*

### 3.3 Entradas Digitales NPN Optoacopladas (`IN1..IN8` en `H3` vía `74HC165` en `IO15/IO16/IO17`)
| Canal | Señal | Función |
| :--- | :--- | :--- |
| `IN1` | Encoder **`CLK` (Fase A)** | Giro horario / antihorario en `LCDMenu` |
| `IN2` | Encoder **`DT` (Fase B)** | Determinación de sentido de giro en `LCDMenu` |
| `IN3` | Encoder **`SW` (`ENTER`)** | Botón `ENTER` en `LCDMenu` (entrar al menú / editar / confirmar) |
| `IN4` | *(Opcional)* Pulsador **`ON/OFF`** o `ESC` | Arranque/parada directa o retorno rápido |
| `IN5` | **Falla Térmica (`AVE`)** | Contacto auxiliar de los protectores térmicos de arrancadores de ventiladores |
| `IN6` | *(Opcional)* Puerta / Remoto | Contacto auxiliar de puerta o habilitación remota |
| `IN7..IN8` | Reserva | Disponibles para futuras señales de campo |

> **Nota sobre `74HC165` (`U6`):** `IN1..IN8` pasan por optoacopladores (`OPT1..OPT8`) hacia un registro de desplazamiento `74HC165` leído por `IO15/IO16/IO17`. El firmware muestreará el `74HC165` cada **1–2 ms** (500–1000 Hz) para leer el encoder sin pérdida de pasos y con total inmunidad al ruido eléctrico.

### 3.4 Salidas a Relé (`CH1..CH6` en `H1`/`H2` — `NO/COM` directos por GPIO)
| Relé `ESS3A22` | GPIO / Bornera | Carga Comandada | Recomendación Eléctrica |
| :--- | :---: | :--- | :--- |
| **CH1 (Relé 1)** | `IO38` (`NO1/COM1`) | **Solenoides Danfoss 2" NA (INLET + OUTLET)** | Accionar mediante **relé de interposición en riel DIN** con supresor RC/MOV en paralelo a las bobinas. |
| **CH2 (Relé 2)** | `IO39` (`NO2/COM2`) | **Ventiladores de Difusores** | Comanda bobina del contactor/arrancador existente (se conservan intactos sus protectores térmicos). |
| **CH3 (Relé 3)** | `IO40` (`NO3/COM3`) | **Alarma / OK (Fail-Safe)** | Energizado en operación normal (`OK`); desenergizado ante alarma crítica o pérdida de energía. |
| **CH4..CH6** | `IO41 / IO42 / IO2` (`H2`) | Reserva | Disponibles para funciones auxiliares futuras *(o separar INLET/OUTLET en dos canales)*. |

---

## 4. Lógica de Control de Proceso

### 4.1 Filosofía Fail-Safe de Válvulas Solenoide Danfoss 2" (Normalmente Abiertas)
Las dos válvulas solenoide de 2" (`INLET` y `OUTLET`) son **Normalmente Abiertas (NA)**:
* **Relé desenergizado (`OFF`):** Válvulas **ABIERTAS** → circula agua helada por el FanCoil → **Cava ENFRIANDO**.
* **Relé energizado (`ON`):** Válvulas **CERRADAS** → se detiene el flujo de agua helada → **Sin demanda de frío**.

> En caso de corte eléctrico del controlador, las válvulas quedan abiertas en posición segura para evitar pérdida de frío sobre el producto (o según la lógica de tablero existente).

### 4.2 Control Proporcional por Tiempo (Time-Proportional ON/OFF)
Para reproducir y mejorar el comportamiento proporcional ON/OFF del controlador original sin provocar golpes de ariete ni desgaste prematuro en las solenoides de 2":

* **Parámetros configurables (guardados en memoria NVS):**
  * $SP$: Setpoint de temperatura (°C, paso `0.1 °C`).
  * $PB$: Banda proporcional (°C, ej. `1.0` a `4.0 °C`, paso `0.1 °C`).
  * $T_c$: Período del ciclo proporcional (ej. `120 s` o `180 s`, configurable).
  * $T_{\min}$: Tiempo mínimo de apertura o cierre continuo (ej. `15–20 s`) para evitar conmutaciones cortas (*short-cycling*).
* **Cálculo del ciclo de enfriamiento ($D \in [0\%, 100\%]$):**
  * Si $T_{amb} \ge SP + PB \implies D = 100\%$ (válvulas abiertas permanentemente, relé `OFF`).
  * Si $T_{amb} \le SP \implies D = 0\%$ (válvulas cerradas permanentemente, relé `ON`).
  * Si $SP < T_{amb} < SP + PB$:
    $$D = \frac{T_{amb} - SP}{PB} \times 100\%$$
  * Dentro de cada ventana $T_c$, las válvulas permanecen abiertas durante $t_{open} = D \cdot T_c$ y cerradas durante $t_{close} = (1 - D) \cdot T_c$, aplicando el recorte $T_{\min}$ en los extremos (si $t_{open} < T_{\min}$ se mantiene cerrada; si $t_{close} < T_{\min}$ se mantiene abierta).

### 4.3 Control de Ventiladores y Manejo de Fallas
* **Ventiladores:** Operan en continuo cuando la cava está en estado `RUN` (o según modo configurado), respetando la señal de falla térmica `DI5`.
* **Falla Térmica (`DI5` activa):** Se registra alarma local en LCD, se desactiva el relé `OK`, se notifica por Modbus y se desenergiza el comando de ventiladores hasta rearme.
* **Falla de Sonda Pt100 (MAX31865):** El chip reporta en hardware RTD abierta, en corto o fuera de rango. Ante falla de la sonda ambiente (`Pt100 #1`), el controlador levanta alarma en LCD/Modbus y pasa a **modo degradado seguro** (ciclo fijo configurable, ej. 50% o según criterio operativo, evitando congelar o calentar la cava).

---

## 5. Interfaz Local (HMI en Caja del KP-100 con `LCDMenu` + Encoder)

* **Pantalla Principal (operación normal):**
  * Línea 1: `PV: 4.2C  SP: 4.0C` (o etiqueta `C8` + estado `RUN`/`STOP`).
  * Línea 2: `FRIO:ON  FAN:ON` (o porcentaje proporcional `D:45%` / mensaje alternado en caso de alarma).
* **Navegación con Encoder Rotativo + librería `LCDMenu`:**
  * **Giro del encoder (`CLK` / `DT`):** desplaza el cursor por los ítems del menú o incrementa/decrementa el parámetro en edición (`±0.1 °C`).
  * **Botón del encoder (`SW` = `ENTER`):** entra al menú, selecciona el ítem a editar y confirma el guardado en **NVS (`Preferences`)**.
  * **Salida / Retorno:** mediante ítem `Volver / Salir` dentro del propio árbol de `LCDMenu` (y/o botón `ESC` opcional en `DI4`).
* **Estructura de Menú (`LCDMenu`):**
  1. **Setpoint ($SP$)** (`°C`)
  2. **Banda Proporcional ($PB$)** (`°C`)
  3. **Ciclo Proporcional ($T_c$)** y **$T_{\min}$** (`s`)
  4. **Estado Cava (`RUN / STOP`)**
  5. **Diagnóstico:** lectura de `Pt100 #1`, `Pt100 #2`, ciclo $D\%$, dirección Modbus ID y estado de entradas/relés.
* Todos los parámetros modificados en sitio o por Modbus se almacenan en **NVS (`Preferences`)** del ESP32-S3 para sobrevivir reinicios.

### 5.1 Dato Complementario: Adaptación del Encoder vía `74HC165` para `LCDMenu`

Dado que las entradas `IN1..IN8` del `ESS3A22` pasan por optoacopladores (`OPT1..OPT8`) y un registro de desplazamiento **`74HC165`** (`IO15/IO16/IO17`), el encoder no se conecta a pines de interrupción directa sino que se desacopla mediante un **adaptador de sondeo rápido a 1 kHz**:

* **Viabilidad temporal:** Un giro manual rápido de un encoder mecánico (20–24 pasos/rev) genera ~40–80 Hz (~12 ms/pulso). Los optoacopladores responden en ~15–20 µs y la lectura completa del `74HC165` en ESP32-S3 tarda ~15 µs; muestreando cada **1 ms (1000 Hz)** se obtiene >10× de sobremuestreo sin pérdida de pasos.
* **Cableado NPN (`H3`):** Común del encoder → `GND`; `CLK` → `IN1`; `DT` → `IN2`; `SW` (`ENTER`) → `IN3`.
* **Decodificación libre de rebotes (Tabla de Cuadratura Gray de 16 estados):**
  ```cpp
  static const int8_t QEM_TABLE[16] = {
     0, -1, +1,  0,
    +1,  0,  0, -1,
    -1,  0,  0, +1,
     0, +1, -1,  0
  };
  ```
  * Cada 1 ms se lee el byte del `74HC165`, se extrae `ab = (CLK << 1) | DT` y se acumula `stepAccum += QEM_TABLE[(prevAB << 2) | ab]`. Los rebotes mecánicos se cancelan automáticamente (`+1` / `-1`).
  * Al alcanzar `+4` o `-4` (o `±2` en encoders *half-step*) se encola el evento lógico `MENU_DOWN` o `MENU_UP`.
  * El pulsador `SW` (`IN3`) aplica un filtro *debounce* de **30 ms** y encola el evento `MENU_ENTER`.
* **Integración con `LCDMenu`:** En `loop()` (o mediante una clase adaptadora `InputInterface`), se consumen los eventos `MENU_UP`, `MENU_DOWN` y `MENU_ENTER` de la cola y se inyectan directamente a `LCDMenu`, manteniendo la interfaz 100% desacoplada del hardware.

---

## 6. Emulación Modbus RTU — Compatibilidad con `FridgeControl` y Nexus

El firmware implementará un **esclavo Modbus RTU** sobre el puerto UART conectado a la interfaz **Waveshare TTL ↔ RS-422** (`9600 bps, 8N1`), replicando exactamente el mapa que consulta `FridgeControl` en [ModbusEngine.cpp](../src/ModbusEngine.cpp) y [Manual_Registros_Modbus_Kide_KP100_Secmatic970.pdf](./Manual_Registros_Modbus_Kide_KP100_Secmatic970.pdf):

| Registro Modbus | Offset Hex | Tipo | Acceso | Parámetro | Escala / Formato |
| :---: | :---: | :---: | :---: | :--- | :--- |
| `30001` | `0x0000` | Input Register (`FC04`) | Lectura | **Temperatura de Cámara** (`Pt100 #1`) | `int16` en `°C × 10` (ej. `42` = `4.2 °C`) |
| `30002` | `0x0001` | Input Register (`FC04`) | Lectura | **Temperatura Sonda 2** (`Pt100 #2`) | `int16` en `°C × 10` |
| `40101` | `0x0064` | Holding Register (`FC03`/`FC06`) | Lectura / Escritura | **Setpoint de Temperatura ($SP$)** | `int16` en `°C × 10` |
| `40102` | `0x0065` | Holding Register (`FC03`/`FC06`) | Lectura / Escritura | **Banda Proporcional ($PB$)** | `int16` en `°C × 10` |
| `00001` | `0x0000` | Coil (`FC01`) | Lectura | **Estado de Frío (Válvulas Abiertas)** | `0 = CERRADAS`, `1 = ENFRIANDO` |
| `00002` | `0x0001` | Coil (`FC01`) | Lectura | **Estado de Ventiladores** | `0 = OFF`, `1 = ON` |
| `00003` | `0x0002` | Coil (`FC01`) | Lectura | **Estado de Alarma / Falla** | `0 = NORMAL`, `1 = ALARMA` |

De este modo, para **FridgeControl** y **Nexus**, la Cava #8 seguirá apareciendo de forma 100% transparente como un controlador **Kide KP-100**, conservando visualización en vivo, tendencias de temperatura y ajuste remoto de Setpoint.

---

## 7. Beneficios Estratégicos

1. **Eliminación definitiva de la obsolescencia:** Se reemplaza un equipo descontinuado de 2004 por hardware industrial moderno y firmware propio mantenible en PlatformIO.
2. **Estándar replicable:** Ante futuras fallas de tarjetas `T-490-0` o mandos `T-486-1` en otras cavas de conservación, el mismo diseño y binario sirven como reemplazo directo configurando únicamente el ID Modbus.
3. **Integración nativa sin modificar `FridgeControl` ni Nexus:** Se conecta directamente al bus RS-422 existente sin cambios de topología ni de software en el servidor central.
4. **Protección mecánica y eléctrica superior:** El control proporcional con $T_{\min}$ y los relés de interposición protegen tanto las solenoides Danfoss de 2" como la electrónica de control.

---

## 8. Datos Pendientes de Confirmación para Iniciar el Firmware

Antes de generar el proyecto PlatformIO y compilar el primer prototipo en banco, solo resta confirmar:
1. **Orden de los 3 pines del `74HC165`** (`IO15`, `IO16`, `IO17` → cuál es `SH/LD` [Latch], `CLK` y `QH` [Data] en el código de prueba del `ESS3A22`).
2. **Resistencia de referencia (`Rref`)** de los módulos MAX31865 adquiridos (típico: `430 Ω` para Pt100, marcada como `431` o `4300`).
3. **Formato físico del LCD I2C** a instalar en la caja del KP-100 (`16×2` o `20×4`).
4. **Tensión de las bobinas** de las 2 solenoides Danfoss de 2" (`220 VAC`, `110 VAC` o `24 VDC`) para dimensionar el supresor RC/MOV o diodo flyback en los relés de interposición.
5. **Dirección Modbus asignada a la Cava #8** en el bus RS-422 de `FridgeControl`.
