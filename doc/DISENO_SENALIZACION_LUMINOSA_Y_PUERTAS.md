# Señalización luminosa, puertas y reconocimiento local
## FridgeControl y satélites FridgeIO — Génica, Planta DALVI

**Actualizado:** octubre de 2026

Este documento describe la organización vigente de las entradas y salidas de señalización. Para consultar las tareas desde la interfaz, véase el [Manual de usuario](../docs/MANUAL_DE_USUARIO.md). Los tiempos predeterminados y las prioridades de alarma se resumen en [RESUMEN_ALARMAS_ISA18_2.md](./RESUMEN_ALARMAS_ISA18_2.md).

## 1. Función del sistema

Cada satélite FridgeIO atiende dos cavas mediante dos canales, A y B. Lee los contactos de puerta, los pulsadores físicos de reconocimiento y los contactos de alarma disponibles; además acciona las luces verde, amarilla y roja y la sirena de cada canal.

El sistema usa dos redes independientes:

- Los controladores KIDE se comunican con FridgeControl por el puerto RS-422 dedicado.
- Los satélites FridgeIO se comunican con FridgeControl por el puerto RS-485 nativo.

La asociación entre una cava y el canal A o B de un satélite se configura desde **Proyecto → Equipos Auxiliares** y se guarda en el maestro. No se asigna automáticamente a partir del número de dirección.

## 2. E/S por satélite

| Señal | Canal A | Canal B |
|---|---|---|
| Puerta | DI 1 | DI 2 |
| Pulsador físico de reconocimiento | DI 3 | DI 4 |
| Contacto de alarma KIDE | DI 5 | DI 6 |
| Entrada auxiliar | DI 7 | DI 8 |
| Luz verde | Relé 1 | Relé 5 |
| Luz amarilla | Relé 2 | Relé 6 |
| Luz roja | Relé 3 | Relé 7 |
| Sirena | Relé 4 | Relé 8 |

El estado de puerta cerrada, el reconocimiento y el contacto KIDE se presentan en **Equipos Auxiliares**. El estado leído de las salidas también se muestra en esa pantalla.

## 3. Respuesta a alarmas

El maestro evalúa las mediciones y el estado de comunicación de los KIDE y comunica al satélite las condiciones de proceso y de pérdida de comunicación. FridgeIO aplica localmente la lógica de puerta, reconocimiento y accionamiento de relés.

Comportamiento general:

1. Una puerta que supera el tiempo de aviso activa la señal amarilla.
2. Si permanece abierta hasta el tiempo crítico, se activa la alarma acústica de puerta.
3. Las alarmas de proceso se indican con luz roja y sirena, salvo que hayan sido reconocidas.
4. La pérdida de comunicación con un KIDE se indica con luz roja intermitente y sin sirena.
5. El pulsador reconoce la alarma de su propio canal. Mientras la causa continúe, silencia la sirena y deja fija la luz correspondiente.
6. La señal visual desaparece cuando la causa se normaliza. El reconocimiento no repara una falla y no genera una re-alarma temporizada.

Si se pierde la comunicación entre el maestro y el satélite, el satélite conserva las últimas banderas de alarma recibidas y sigue atendiendo localmente las entradas de puerta y reconocimiento. Esto no sustituye la comprobación de la causa ni garantiza que los datos remotos sigan actualizados.

## 4. Pruebas desde la interfaz

En **Proyecto → Equipos Auxiliares**, personal autorizado puede ejecutar una prueba general breve o una prueba temporal de una salida. Antes de probar:

- Coordine la prueba con el personal que trabaja junto a la cava.
- Compruebe que no haya una alarma real que pueda confundirse con la prueba.
- Finalice con **Auto / Apagar** para devolver las salidas al control automático.

La prueba verifica la respuesta de las salidas; no confirma por sí sola que la instalación de campo, la lámpara o el cableado estén en buenas condiciones.

## 5. Límites y validación

La lógica toma ISA-18.2 como referencia de gestión de alarmas, pero esta documentación no declara certificación ni conformidad integral con la norma. Los valores predeterminados pueden ajustarse desde la pantalla de alarmas por personal autorizado.

El cableado de potencia, la alimentación de torretas, los contactos y las terminaciones de comunicaciones deben verificarse con los diagramas de los equipos instalados y por personal calificado. No se prescribe aquí un valor de resistencia terminal universal.
