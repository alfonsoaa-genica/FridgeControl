# Integración MQTT con FUXA

## 1. Alcance de la implementación

FridgeControl publica periódicamente telemetría de las cavas, de los satélites FridgeIO y del maestro. La frecuencia configurada es de tres segundos. Los tópicos usan la raíz (`base_topic`) configurada en la pantalla MQTT; por defecto es `genica/dalvi/cavas`.

La versión actual no publica los tópicos de eventos instantáneos `/eventos` que aparecen en algunos diseños preliminares. Tampoco procesa órdenes MQTT para accionar relés de FridgeIO. No configure tags de FUXA esperando esas funciones.

## 2. Tópicos publicados

```text
{base_topic}/maestro/status
{base_topic}/maestro/telemetria
{base_topic}/cavas/{cava_id}/telemetria
{base_topic}/nodos/{node_id}/telemetria
```

### Estado del maestro

`{base_topic}/maestro/status` publica `online` al conectar. El servicio de aplicación no publica explícitamente `offline` al desconectarse. No use este tópico para detectar desconexiones hasta confirmar que la configuración de Last Will del cliente MQTT lo garantiza en el equipo desplegado.

### Estado de una cava

`{base_topic}/cavas/{cava_id}/telemetria` incluye, según la configuración y los datos disponibles:

- Identificación: `cava`, `descripcion`, `tipo`.
- Mediciones: `temp_pv`, `temp_sp`, `temp_evap`, `hr_pv`, `hr_sp`, `has_humidity`.
- Estados: `cooling`, `fan`, `defrost`, `heating`, `humidifier`, `exhaust`, `door_closed`, `kide_alarm`.
- Alarmas: `alarm_temp_high`, `alarm_hr_low`, `alarm_hr_high`, `alarm_active`.
- Comunicación: `comm_status`, `comm_ok`, `rtt_ms`, `quality_pct`.
- Fecha y hora: `ts` y `datetime`.

Aunque la interfaz de operador no muestra evaporador, desescarche ni vapor, algunos de esos campos todavía están incluidos en el mensaje MQTT por compatibilidad con consumidores existentes. No interprete `cooling` como estado de un compresor: el alcance de FridgeControl es la supervisión de cavas con FanCoils.

Ejemplo ilustrativo:

```json
{
  "cava": "C3",
  "descripcion": "Cava 3",
  "tipo": "maduracion",
  "temp_pv": 12.1,
  "temp_sp": 12.0,
  "temp_evap": -2.1,
  "hr_pv": 84.8,
  "hr_sp": 85.0,
  "has_humidity": true,
  "cooling": 1,
  "fan": 1,
  "defrost": 0,
  "heating": 0,
  "humidifier": 0,
  "exhaust": 0,
  "door_closed": true,
  "kide_alarm": false,
  "alarm_temp_high": 0,
  "alarm_hr_low": 0,
  "alarm_hr_high": 0,
  "alarm_active": false,
  "comm_status": "ONLINE",
  "comm_ok": 1,
  "rtt_ms": 18,
  "quality_pct": 100.0,
  "ts": 1792959900,
  "datetime": "2026-10-25 20:25:00"
}
```

Los valores reales dependen del controlador y de la configuración de cada cava. Los números de punto flotante se publican como valores JSON.

### Estado de un satélite FridgeIO

`{base_topic}/nodos/{node_id}/telemetria` publica `node_id`, `online`, `calidad_pct`, `rtt_ms`, `cava_a`, `cava_b`, los objetos `entradas` y `reles`, las temperaturas `temp_backup_a` y `temp_backup_b`, y `ts`.

Dentro de `entradas` se publican `puerta_a`, `ack_a`, `kide_alarm_a`, `puerta_b`, `ack_b` y `kide_alarm_b`. Dentro de `reles` se publican los ocho estados, con nombres como `rele_1_verde_a` y `rele_8_sirena_b`.

### Estado del maestro

`{base_topic}/maestro/telemetria` incluye `dispositivo`, `uptime_sec`, `heap_free`, `cavas_totales` y `nodos_totales`.

## 3. Setpoints recibidos por MQTT

El maestro se suscribe a `{base_topic}/cavas/+/cmd/setpoint`. Para que la orden pueda dirigirse a una cava, el payload JSON debe incluir `cava` o `target` con su identificador.

Cambiar temperatura:

```json
{"cava":"C3","temp_sp":12.0}
```

Cambiar humedad:

```json
{"cava":"C4","hr_sp":85.0}
```

También se aceptan los formatos `{"cava":"C3","variable":"temp","value":12.0}` y `{"cava":"C4","variable":"hr","value":85.0}`. El maestro encola la escritura al controlador correspondiente; MQTT no confirma por sí solo que el equipo haya aplicado físicamente el cambio. Verifique la telemetría posterior y aplique los controles de autorización de la planta antes de habilitar escrituras desde SCADA.

## 4. Configuración de FUXA

1. Configure en FUXA una conexión al mismo broker y puerto establecidos para FridgeControl.
2. Use exactamente la raíz configurada en `base_topic`.
3. Cree tags de lectura con el tópico de telemetría de la cava y el campo JSON correspondiente, por ejemplo `$.temp_pv` o `$.temp_sp`.
4. Si va a permitir cambios de setpoint, publique JSON con el identificador de cava y uno de los formatos descritos arriba. Restringa el acceso de escritura y pruebe primero en condiciones autorizadas.

Ejemplo:

| Tag | Tópico | Campo |
|---|---|---|
| `C3_Temp_PV` | `{base_topic}/cavas/C3/telemetria` | `$.temp_pv` |
| `C3_Temp_SP` | `{base_topic}/cavas/C3/telemetria` | `$.temp_sp` |
| `C3_Online` | `{base_topic}/cavas/C3/telemetria` | `$.comm_ok` |
| `FridgeIO_100_Online` | `{base_topic}/nodos/100/telemetria` | `$.online` |
