# Análisis técnico de la red de datos de cavas
## FridgeControl — Génica, Planta DALVI

**Actualizado:** octubre de 2026
**Plataforma maestra:** Waveshare Industrial ESP32-S3 WiFi Relay 6CH

## 1. Alcance

FridgeControl supervisa cavas de agua helada equipadas con FanCoils y controladores KIDE. No controla compresores ni la producción central de agua helada. Los satélites FridgeIO atienden las entradas de puerta y reconocimiento y accionan la señalización local.

La implementación del maestro usa dos puertos seriales separados. No existe un puente que convierta la red de FridgeIO en el bus de los KIDE:

| Puerto | Medio | Uso | Direcciones Modbus |
|---|---|---|---|
| 1 | RS-485 nativo, 2 hilos, semidúplex | Satélites FridgeIO | 100–247 |
| 2 | RS-422, 4 hilos, dúplex completo, por MAX3232 y FA-ISOCON | Controladores KIDE de las cavas | 1–99 |

En la placa Waveshare, el puerto 1 usa GPIO 17 (TX) y GPIO 18 (RX); el puerto 2 usa GPIO 4 (TX) y GPIO 5 (RX). Cada bus cuenta con su propia instancia serial, cola de comandos, rutina de sondeo y métricas.

## 2. Supervisión de cavas

El maestro recoge las mediciones y estados disponibles de cada controlador. La aplicación muestra temperatura actual y consigna; en cavas configuradas para humedad, también presenta humedad actual y consigna. La vista de cavas en vivo conserva los indicadores de frío y ventilador. No muestra indicadores de desescarche, vapor, temperatura del evaporador ni detalles del enlace de comunicación.

La configuración de controladores reconoce los perfiles KIDE KP-100 y KIDEMATIC 970. Los registros consultados y los factores de escala deben corresponder al perfil y al manual del controlador instalado; no se debe inferir el tipo de una cava únicamente por el valor de un registro.

Las alarmas configurables incluyen temperatura alta, límites de humedad cuando aplican y temporizaciones de puerta abierta. Los parámetros actuales y su comportamiento están resumidos en [RESUMEN_ALARMAS_ISA18_2.md](./RESUMEN_ALARMAS_ISA18_2.md).

## 3. Descubrimiento y diagnóstico

El sistema mantiene escáneres y métricas separados para ambos buses:

- **Cavas KIDE:** escaneo de direcciones 1–99, respuesta, tiempo de ida y vuelta y calidad de comunicación.
- **Satélites FridgeIO:** escaneo de direcciones 100–247 y diagnóstico independiente de sus respuestas.
- La interfaz **Diagnóstico Modbus** permite iniciar un escaneo, consultar estadísticas y hacer ping a una dirección.
- **Equipos Auxiliares** muestra el estado, asociación de canales y métricas de los satélites FridgeIO.

Endpoints principales del diagnóstico:

- `POST /rest/diagnostic/scan`: iniciar un escaneo.
- `GET /rest/diagnostic/scan`: consultar estado o resultados.
- `GET /rest/diagnostic/stats`: consultar estadísticas de los dos buses.
- `POST /rest/diagnostic/ping`: probar una dirección.

La calidad de enlace es una medida de respuestas correctas respecto de las solicitudes; por sí sola no determina la causa física de una falla. Revise cableado, alimentación, dirección y terminación con personal calificado antes de intervenir la instalación.

## 4. Tendencias

El maestro conserva en RAM un máximo de 288 muestras por cava, con una muestra cada cinco minutos. El historial cubre hasta 24 horas cuando existe una ventana completa de datos. Cada muestra guarda marca de tiempo, temperatura y humedad cuando corresponde. El buffer es volátil: un reinicio puede dejar menos de 24 horas disponibles.

La interfaz consulta `GET /rest/history?cava={id}`. El formato de respuesta y su lectura están descritos en [HISTORICAL_TRENDS_NDJSON.md](../docs/HISTORICAL_TRENDS_NDJSON.md).

## 5. Integración de campo

Conserve la separación eléctrica y lógica de los buses: los KIDE se conectan al puerto RS-422 dedicado y los satélites FridgeIO al RS-485 nativo. No conecte ambos segmentos como si fueran un único bus ni instale terminadores por suposición.

Antes de modificar una línea existente, confirme la topología, polaridad, terminación e interfaz de cada equipo con los planos y manuales del fabricante y con el responsable eléctrico de planta. La extracción de una pasarela anterior o la colocación de una resistencia terminal requiere validación específica en campo.

## 6. Documentación relacionada

- [Manual de usuario](../docs/MANUAL_DE_USUARIO.md): tareas habituales de operadores y mantenimiento.
- [Estado del proyecto y roadmap](./ESTADO_DEL_PROYECTO_Y_ROADMAP.md): arquitectura, estado de banco y próximos pasos.
- [Resumen de alarmas](./RESUMEN_ALARMAS_ISA18_2.md): umbrales y respuesta de la señalización.
- [Diseño de señalización](./DISENO_SENALIZACION_LUMINOSA_Y_PUERTAS.md): entradas, salidas y comportamiento local de FridgeIO.
- [Integración MQTT](../docs/FUXA_MQTT_INTEGRATION.md): tópicos y cargas publicadas actualmente.
