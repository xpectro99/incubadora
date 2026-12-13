# Incubadora · seguimiento de la incubación

Web app (HTML, CSS y JavaScript, sin servidor) para seguir la incubación de 7 huevos de gallina sedosa de Japón y 3 de ponedora, puestos el 13 de diciembre de 2026. Pensada para iPhone: en Safari, **Compartir → Añadir a pantalla de inicio**, y se abre a pantalla completa y sin conexión.

- **Hoy**: día de incubación, próximo hito, qué ocurre dentro del huevo, tareas del día, registro de temperatura y humedad con gráfica, y consejo diario.
- **Calendario**: fases, días con hitos (ovoscopias, bloqueo, eclosión), ficha de cada día con tareas y notas, y exportación al Calendario del iPhone (.ics) con avisos.
- **Huevos**: ficha de cada huevo con nombre, estado, resultados de las ovoscopias y notas.
- **Guía**: parámetros, volteo, ovoscopia, bloqueo, eclosión, criadora, curiosidades de las sedosas y problemas frecuentes.

Los datos se guardan en el propio móvil (localStorage). Desde Ajustes se pueden exportar e importar para pasarlos a otro teléfono.

Para probar otro día: añade `?hoy=AAAA-MM-DD` a la dirección.
