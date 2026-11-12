<h1 align="center">FridgeControl</h1>
<h2 align="center">Manual funcional de usuario</h2>

## 1. Propósito y alcance

FridgeControl es el sistema de supervisión de las cavas de la planta. Reúne en una sola interfaz la información de operación, las alarmas, las tendencias y el estado de los equipos auxiliares para ayudar al personal a detectar condiciones que requieren atención y coordinar una respuesta.

El sistema supervisa cavas de agua helada que utilizan unidades FanCoil para distribuir el aire frío. No controla compresores ni la producción central de agua helada. La información visible depende de los equipos instalados, de la configuración de cada cava y de que exista comunicación.

Este manual describe qué ofrece cada módulo, cómo utilizarlo según la responsabilidad de cada área y qué límites de acceso deben respetarse. No reemplaza los procedimientos de operación, calidad, inocuidad, mantenimiento ni respuesta a emergencias definidos por la planta.

## 2. Modelo de acceso por niveles

El modelo organizacional previsto define tres niveles de acceso. Los perfiles indican la responsabilidad esperada; la cuenta personal y los permisos configurados determinan lo que cada usuario puede hacer.

| Nivel | Perfiles | Alcance funcional previsto |
|---|---|---|
| **1. Administrador de TI/TO (superusuario)** | Personal designado de TI/TO | Acceso administrativo completo a todos los módulos: configuración general, usuarios y seguridad, cavas, consignas, alarmas, asociaciones y pruebas de equipos auxiliares, conectividad, diagnóstico y mantenimiento del sistema. |
| **2. Ajustes de operación** | Supervisor de Producción, Supervisor de Mantenimiento y Analista de Calidad | Responsabilidad compartida para ajustar consignas de temperatura y humedad de las cavas, con el fin de mejorar el desempeño del proceso. El alcance es el ajuste de consignas; no incluye administración general del sistema ni cambios de conectividad. |
| **3. Consulta ejecutiva** | Gerentes y Presidencia | Solo visualización de **Cavas en Vivo** y consolidación de una vista general del estado de alarma de cada cava. Este nivel está **en desarrollo (Work in Progress)**. |

**Todos los niveles:** cada usuario podrá cambiar su propia contraseña desde el menú de usuario, sin necesitar permisos de administrador. Esta capacidad ya existe en la aplicación actual y es independiente de los permisos sobre los módulos.

### Estado de implementación de los permisos

La matriz anterior describe el modelo de acceso deseado y no debe interpretarse como una descripción completa de los permisos ya configurados. Actualmente, la aplicación utiliza principalmente una distinción entre cuenta administradora y cuenta no administradora; no implementa de forma granular los tres niveles ni separa los permisos de Producción, Mantenimiento, Calidad y Gerencia. Varias funciones de modificación, incluidos controles de consignas, están restringidas a cuentas administradoras.

Por tanto, el acceso de nivel 2 para los tres perfiles y la vista ejecutiva consolidada de nivel 3 deben considerarse pendientes de implementación y validación. Hasta que se habiliten explícitamente en el software, se aplican los permisos efectivos de la cuenta existente y los procedimientos de autorización de la planta. No comparta cuentas ni use una cuenta de superusuario para tareas de consulta.

El acceso a la aplicación tampoco autoriza intervenciones físicas: abrir tableros, modificar cableado, cambiar sensores o manipular alimentación requiere los permisos de trabajo y la coordinación definidos por la planta.

## 3. Capacidades del producto

### 3.1. Supervisión de cavas

- Presenta una tarjeta por cava configurada.
- Muestra temperatura actual y consigna; en cavas con humedad habilitada, también humedad actual y consigna.
- Indica si el frío y el ventilador están activos.
- Resume el estado de la cava como normal, en alarma o sin comunicación.
- Permite abrir una vista ampliada con las mediciones y una gráfica histórica disponible.

Una lectura ausente o una cava sin comunicación no equivale a una condición normal. Confirme el estado por el procedimiento de la planta antes de tomar decisiones sobre el producto.

### 3.2. Alarmas y señalización local

El sistema informa condiciones como temperatura fuera del límite configurado, humedad fuera de límites cuando aplica, puerta abierta durante demasiado tiempo, alarma del controlador o pérdida de comunicación. Las torretas y sirenas asociadas ofrecen indicación local en el área de las cavas.

El reconocimiento mediante el pulsador físico indica que una persona atendió la alarma y puede silenciar la sirena mientras la causa siga activa. No corrige la causa, no elimina por sí solo la indicación visual ni sustituye una inspección. Consulte [Resumen de alarmas ISA-18.2](../doc/RESUMEN_ALARMAS_ISA18_2.md) para el comportamiento y los valores predeterminados.

### 3.3. Historial de mediciones

La vista ampliada puede mostrar hasta 24 horas de temperatura y, cuando aplica, humedad. El historial reside en memoria del equipo y puede estar incompleto después de un reinicio o interrupción. Es una ayuda de supervisión; no debe considerarse un registro permanente o un sustituto de los registros oficiales de calidad.

### 3.4. Equipos auxiliares

Los módulos auxiliares añaden supervisión y señalización local a dos cavas por equipo. Recogen el estado de las puertas, los botones físicos de reconocimiento de alarmas y los contactos de alarma disponibles en los controladores; también accionan las luces y sirenas de cada cava. Además, pueden leer una sonda de temperatura adicional e independiente del controlador frigorífico principal. Esta lectura, que la pantalla identifica como **Temperatura de respaldo**, sirve como referencia para contrastar la medición principal y ayudar a confirmar una condición o detectar una diferencia que requiera revisión.

En la práctica, estas funciones ayudan a:

- **Advertir en el área de trabajo:** las luces y sirenas pueden llamar la atención del personal cercano ante una condición que requiere revisión, sin depender únicamente de que alguien esté mirando la pantalla.
- **Detectar puertas que quedan abiertas:** la señal local cambia según el tiempo que la puerta permanece abierta, para facilitar una respuesta antes de que la situación se prolongue.
- **Atender sin confundir reconocimiento con solución:** el pulsador permite indicar que alguien atendió la alarma y puede silenciar la sirena mientras persista la causa; la indicación visual permanece hasta que la condición se normalice.
- **Contrastar la temperatura:** cuando la sonda adicional está habilitada y disponible, su lectura independiente permite compararla con la informada por el controlador principal. Una diferencia puede ayudar a identificar una situación que Calidad o Mantenimiento deban investigar. El sistema no realiza una comparación automática ni cambia a esta sonda para controlar la cava o activar las alarmas principales.
- **Consultar señales adicionales:** el estado del contacto de alarma del controlador aporta otra referencia para revisar una condición. Estas señales apoyan la supervisión, pero no garantizan redundancia ni sustituyen la verificación física o el procedimiento de planta.
- **Identificar mejor una falla:** el estado de conexión del equipo auxiliar y de sus canales ayuda a comunicar qué equipo o cava requiere revisión. Si se pierde comunicación con el maestro, el satélite conserva las últimas banderas de alarma recibidas y sigue atendiendo localmente las entradas de puerta y reconocimiento; por ello, las banderas remotas conservadas no garantizan que la información esté actualizada.

La señalización y las lecturas auxiliares complementan la supervisión de FridgeControl; no sustituyen los controladores, la inspección de la cava ni los procedimientos de respuesta de la planta.

### 3.5. Diagnóstico e integración

El módulo de diagnóstico ayuda al personal técnico a determinar si los controladores de cavas y los equipos auxiliares responden al sistema, revisar tiempos de respuesta y observar métricas de comunicación. La integración MQTT puede compartir telemetría con sistemas corporativos como FUXA, según la configuración habilitada.

## 4. Módulos de la aplicación

Los nombres pueden variar ligeramente según el idioma o la versión instalada.

### Proyecto → Cavas en Vivo

Es la vista principal para supervisar la operación:

1. Abra una tarjeta para identificar la cava y revisar su estado.
2. Compare la lectura actual con la consigna. En las cavas con humedad, revise ambos valores.
3. Use el estado y los valores destacados para reconocer condiciones que necesitan seguimiento.
4. Abra la vista ampliada para consultar la gráfica histórica.
5. Si aparece **Sin comunicación**, trate las lecturas como no disponibles y comunique la condición al área responsable.

En la vista ampliada, **Apertura de puerta y atención** presenta el tiempo
abierto observado y el promedio desde la advertencia amarilla hasta la primera
pulsación del botón. La cobertura indica cuánto del período de 24 horas tiene
información válida; los tramos grises son desconocidos, no puertas cerradas.
Una pulsación durante la advertencia cuenta como atención, pero no equivale
necesariamente al reconocimiento de la alarma crítica. Las horas se muestran
según la zona horaria del navegador.

Personal autorizado puede encontrar controles de edición de cava o alarmas junto a la tarjeta. No los utilice para experimentar.

### Proyecto → Alarmas ISA-18.2

Permite revisar y, para cuentas administradoras, ajustar por cava los tiempos de aviso de puerta y los parámetros de alarma de temperatura. Los valores visibles en pantalla deben cambiarse solo con aprobación del responsable del proceso. Después de guardar, confirme el mensaje de éxito y el valor que vuelve a mostrar la aplicación.

El reconocimiento físico de una alarma y la configuración de los parámetros son acciones distintas: reconocer no cambia los límites ni temporizaciones.

### Proyecto → Equipos Auxiliares

Presenta los equipos auxiliares, su estado de conexión y los canales A y B asociados:

- Estado de conexión del equipo.
- Cava asignada a cada canal.
- Estado de puerta, botón de reconocimiento y contacto de alarma del controlador.
- Estado de las luces y sirena.
- Lectura de la sonda de temperatura adicional cuando está habilitada y disponible, para contrastarla con la medición del controlador principal.

Esta vista facilita localizar qué equipo y canal corresponden a una cava y revisar qué señales auxiliares están disponibles, lo que ayuda a orientar un aviso o diagnóstico. Compare la lectura adicional con la del controlador como referencia; la aplicación no sustituye mediciones ni genera automáticamente una alarma por diferencias entre ambas. El personal administrador puede guardar asociaciones de canales, habilitar el bus de sensores de respaldo y realizar pruebas temporales de luces. Coordine toda prueba con Producción y con el personal cercano: una señal de prueba puede confundirse con una alarma real. Use **Auto / Apagar** al finalizar para devolver las salidas a su funcionamiento normal.

### Proyecto → Diagnóstico Modbus

Herramienta destinada principalmente a Mantenimiento y TI/TO. Incluye escaneo de equipos, prueba de respuesta individual, estadísticas por red y consola de trazas para personal técnico.

La finalidad es localizar el alcance de una falla y reunir datos para su atención; las métricas no determinan por sí solas su causa. Antes de cambiar conexiones o equipos, coordine la intervención y consulte los planos y procedimientos de planta. Para detalles de redes y diagnóstico, consulte el [análisis técnico de red](../doc/ANALISIS_TECNICO_RED_DATOS_CAVAS.md).

### Proyecto → Auditoría de Operaciones

La bitácora registra determinadas acciones de configuración y operación, por ejemplo cambios de consignas, alarmas y datos de cavas. Ayuda a reconstruir quién realizó una acción y cuándo, cuando esos datos estén disponibles. La pantalla está restringida a cuentas administradoras. La bitácora no debe limpiarse como parte de una revisión normal; solicite autorización según la política de retención de la planta.

### WiFi, MQTT, Punto de Acceso y Hora

Estos módulos gestionan la conectividad del equipo y sus integraciones:

- **WiFi:** consulta del estado de conexión; la búsqueda y configuración de redes requiere privilegios administrativos.
- **MQTT:** consulta y ajuste de la conexión al broker y de la raíz de tópicos; los cambios requieren privilegios administrativos.
- **Punto de Acceso:** información y configuración del acceso local del equipo, según las funciones habilitadas.
- **Hora de red:** estado y configuración de sincronización horaria, si está habilitada.

Son ajustes de soporte, no controles de operación de las cavas. Un cambio puede afectar el acceso remoto, la integración SCADA o la hora de los registros. Coordine y documente cualquier modificación con TI/TO.

### Seguridad y Sistema

La sección de seguridad permite a las cuentas administradoras gestionar usuarios y ajustes de seguridad. La sección de sistema permite consultar el estado del equipo y ofrece funciones administrativas de mantenimiento, que pueden incluir actualización de firmware o archivos del sistema según la configuración. No realice estas operaciones durante la producción sin una ventana y un plan de mantenimiento aprobados.

Las cargas de firmware y filesystem se realizan mediante HTTP desde Sistema; el servicio independiente ArduinoOTA no está disponible. En Waveshare, la interfaz está integrada en el firmware, por lo que cargar solo el filesystem no actualiza las pantallas.

### Cambiar la contraseña propia

Cada usuario autenticado puede abrir el menú con su nombre en la barra superior, elegir **Cambiar contraseña**, escribir la nueva clave y repetirla para confirmar. No necesita permisos administrativos y cambiar su clave no modifica su nivel de acceso.

En la versión actual, la aplicación exige al menos cuatro caracteres y no solicita la contraseña anterior. Antes del despliegue del modelo RBAC, TI/TO debe validar si estos requisitos son adecuados para la política de seguridad de la planta y si deben reforzarse. El cambio de clave de otro usuario corresponde al administrador de Seguridad.

## 5. Guía por área

### Analistas de Calidad

1. Consulte la cava y confirme que la lectura corresponde al equipo correcto.
2. Revise las mediciones actuales, sus consignas y cualquier alarma activa.
3. Abra la gráfica si necesita contexto reciente.
4. Registre los hallazgos en el sistema documental aprobado por Calidad.
5. Como parte del nivel 2 previsto, participe con Producción y Mantenimiento en los ajustes autorizados de consignas de temperatura y humedad.

La gráfica del producto es temporal y puede no cubrir 24 horas completas. Para una desviación o dato ausente, siga el procedimiento de calidad y confirme por un medio independiente establecido por la planta. El permiso de nivel 2 aún no está implementado de manera separada en el software.

### Supervisor de Producción

1. Revise el resumen de cavas al inicio y durante el turno.
2. Ante una alarma, identifique la cava y coordine la respuesta con el personal en el área.
3. Confirme que una puerta se cierre o que la causa se atienda según el procedimiento.
4. Como parte del nivel 2 previsto, acuerde con el Supervisor de Mantenimiento y el Analista de Calidad los ajustes de consignas de temperatura y humedad necesarios para el desempeño de la cava.
5. Escale alarmas persistentes o pérdida de comunicación a las áreas responsables.

El nivel 2 contempla consignas, no la modificación de límites de alarma ni de configuración técnica. Este permiso compartido aún no está implementado por separado en el software.

### Gerente de Planta

Use **Cavas en Vivo** para obtener una visión general de la operación. Las condiciones normales, alarmas y pérdidas de comunicación permiten priorizar el seguimiento, pero no sustituyen la evaluación del proceso ni los informes de las áreas responsables.

### Supervisor de Mantenimiento

Como parte del nivel 2 previsto, revise con Producción y Calidad las condiciones de la cava antes de acordar ajustes de consignas de temperatura y humedad. Coordine la atención de alarmas persistentes y las intervenciones requeridas. El ajuste compartido de consignas aún no está implementado como permiso separado en la aplicación.

### Gerentes y Presidencia

El nivel previsto es de solo lectura: consultar **Cavas en Vivo** y una vista consolidada del estado de alarma de cada cava, sin modificar consignas ni configuraciones. La vista ejecutiva consolidada está **en desarrollo (Work in Progress)**. Hasta que se implemente, las pantallas visibles dependen de la cuenta y de las funciones disponibles en la versión instalada.

Este nivel incluye a Gerencia de Planta y Gerencia de Mantenimiento. Para una alarma que requiera análisis o intervención, el gerente puede comunicar la cava afectada y coordinar el seguimiento con Supervisión, Calidad y TI/TO; el perfil no contempla ejecutar diagnósticos técnicos ni modificar parámetros.

Como cualquier usuario, puede cambiar su propia contraseña desde el menú de usuario.

### Administrador de TI/TO (superusuario)

El nivel 1 previsto concentra en personal designado de TI/TO la responsabilidad por la administración completa de la plataforma. Incluye la resolución de fallas de conectividad, comunicación e integración, así como la gestión de usuarios y los ajustes de los módulos del sistema. Registre los cambios y coordine con el área dueña del proceso antes de cambiar consignas, alarmas o asociaciones operativas.

El superusuario debe utilizar sus permisos amplios solo para tareas autorizadas. La capacidad técnica de modificar un parámetro no sustituye la aprobación del responsable operativo o de Calidad, ni los permisos de trabajo para intervenir físicamente los equipos.

Cada usuario, incluido el superusuario, cambia su propia contraseña desde el menú de usuario. La administración de usuarios permite gestionar las credenciales de otras cuentas.

## 6. Respuesta básica ante una condición

### Cava en alarma

1. Identifique la cava y lea el tipo de alarma o valor destacado.
2. Avise al responsable operativo y siga el procedimiento de planta.
3. Verifique físicamente la condición cuando corresponda.
4. Si hay una alarma acústica, el personal en el lugar puede usar el pulsador físico de reconocimiento según el procedimiento. La causa debe seguir atendiéndose hasta normalizarse.

### Cava sin comunicación

1. No considere vigente la última lectura que se muestra o valores sustituidos por guiones.
2. Anote qué cava aparece afectada y desde cuándo.
3. Informe a Mantenimiento y TI/TO para que determinen el alcance y la respuesta.
4. No desconecte o reconecte equipos de campo sin autorización.

### Equipo auxiliar desconectado

Informe el identificador del equipo, las cavas de sus canales y el estado de las luces o entradas que indique la aplicación. La señalización local puede conservar su último estado mientras se resuelve la comunicación; verifique la situación en la cava.

### No se puede guardar o no aparece una función

Compruebe que inició sesión con su propia cuenta. Algunas funciones requieren permisos administrativos o pueden no estar habilitadas en la instalación. Solicite acceso al responsable; no intente evitar los controles.

## 7. Mejoras propuestas y pendientes de validación

### Reporte diario de temperatura y humedad por cava

Se propone incorporar un reporte diario del comportamiento de temperatura de cada cava y, donde aplique, de humedad relativa. La mejora busca apoyar al personal de Calidad, que actualmente prepara este reporte dos veces al día, y reducir la recopilación manual de datos.

Esta función **aún no está implementada**. Antes de diseñarla, Calidad debe validar el formato y el uso esperado. En la discusión se recomienda acordar:

- Si se requiere un reporte por día con dos cortes o revisiones, un reporte por cada revisión, o ambos.
- Horarios, periodo cubierto, zona horaria y tratamiento de cambios de turno.
- Identificación de cava, descripción, unidades, consignas y variables que deben aparecer.
- Si se necesitan valores puntuales, mínimos y máximos, promedios, gráficas o una combinación de estos.
- Cómo representar alarmas, datos fuera de rango, pérdidas de comunicación, muestras ausentes y periodos incompletos.
- Formato de entrega requerido (por ejemplo, PDF, hoja de cálculo o ambos) y método de distribución.
- El envío automatizado se dirigiría a cuentas Outlook que ya están registradas; por tanto, no sería necesario crear cuentas nuevas. Como propuesta, Calidad configuraría el reporte y seleccionaría los destinatarios existentes.
- Para la Fase 2, Nexus tendrá un LiveView gerencial con visualización de temperaturas, humedades cuando apliquen y alarmas de cada cava. El alcance descrito para Nexus es de visualización; no se debe asumir que el puente previsto también generará o enviará este reporte por correo.
- Como alternativa a evaluar, un servidor corporativo Linux existente podría recibir la información de las cavas y encargarse de preparar y enviar el reporte a Outlook mediante el servicio de correo autorizado por la empresa. En este esquema, el ESP32 canalizaría las mediciones y estados; la programación del reporte y el envío se realizarían en el servidor, sin cargar esa responsabilidad ni credenciales de correo en el equipo de campo.
- Esta opción parece separar las responsabilidades de forma conveniente, pero aún deben confirmarse la conectividad entre FridgeControl y el servidor, el mecanismo de intercambio de datos, la disponibilidad y retención del histórico, la generación del formato requerido y el servicio corporativo de correo. Nexus mantiene el alcance de LiveView gerencial de Fase 2 indicado arriba; no se asume que participe en el envío del reporte.
- Calidad podría administrar la configuración funcional del reporte y seleccionar los destinatarios existentes. TI/TO participaría en la habilitación de la integración con el servidor y correo corporativos, así como en la resolución de fallas técnicas. No se deben guardar contraseñas personales de correo en FridgeControl.
- Frecuencia y hora del envío, así como qué hacer si la generación o el envío falla. Calidad definiría estos criterios y daría seguimiento al contenido del reporte.
- Necesidades de trazabilidad: fecha de generación, fuente de datos, usuario que genera o revisa el reporte y política de conservación.
- Si el reporte sirve como apoyo de consulta o si debe formar parte de un registro oficial sujeto al procedimiento de Calidad.

El historial actual del sistema se mantiene principalmente en memoria y puede no cubrir un día completo después de reinicios o interrupciones. Por ello, antes de prometer un reporte diario completo o utilizarlo como evidencia formal, será necesario validar la disponibilidad, continuidad, almacenamiento y retención de los datos requeridos.

## 8. Capturas e imágenes del sistema

En una próxima revisión se incorporarán capturas propias de la versión desplegada, junto a los módulos y pasos correspondientes. Las imágenes deberán mostrar nombres y estados de ejemplo aprobados por la planta y excluir contraseñas, direcciones sensibles, datos personales y cualquier información que no deba difundirse.

## 9. Glosario

| Término | Significado |
|---|---|
| **Consigna** | Valor objetivo configurado para temperatura o humedad. |
| **Actual / PV** | Medición que informa el controlador. |
| **ACK / Reconocimiento** | Acción física que indica que alguien atendió la alarma; puede silenciar la sirena mientras persiste la causa. |
| **Canal A / Canal B** | Cada una de las dos cavas atendidas por un equipo auxiliar. |
| **FanCoil** | Unidad que hace circular y distribuye el aire frío dentro de la cava. |
| **Online** | El equipo responde al sistema en ese momento. |
| **Sin comunicación** | El sistema no recibe respuesta actual del equipo; requiere seguimiento. |
| **MQTT** | Medio de intercambio de telemetría entre FridgeControl y otros sistemas, si está configurado. |
