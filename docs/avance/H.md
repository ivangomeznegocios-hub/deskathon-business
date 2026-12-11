# Carril H · avance
Actualizado: 16:50

**Graves abiertos: 1 · Medios: 2 · Detalles: 5 · Última pasada completa: — (1.ª pasada en celular en curso)**

## Tareas de segunda vuelta abiertas por H (16:10, viernes 11)
- **T-15** · D2 · Landing, segunda vuelta — cuenta Igv · claude-opus-5-5 · max
- **T-16** · E2 · Marca e imágenes, segunda vuelta — cuenta Equipo · claude-opus-5-5 · max
- **T-17** · F2 · Redes, Google y Publicidad, segunda vuelta — cuenta Claude Code · claude-opus-5-5 · max

Las tres abrieron a la primera en la cuenta pedida (no hizo falta usar "Club"). Corren en segundo plano y
reportan por sus bitácoras (`docs/avance/D2.md`, `E2.md`, `F2.md`).

## Ya funciona (visto con mis ojos)
- Inicio en 390 × 844: título, subtítulo, campo, ejemplos de un toque, "Empezar".
- Plática con la Gerenta: 3 tarjetas "¿es tu negocio?" (sí, sí, no), respuesta por escrito, botones rápidos,
  "Dejar para después" en WhatsApp. Llamado con motivos, "Hoy no entran" con su porqué y "Activarla" (Publicidad
  entra con "La activaste tú"). "Bajar al hormiguero ↓".
- Hormiguero en celular con cámaras, globitos "¿Me ayudas?", píldora guía y dock con 6 hormiguitas.
- Ficha "Colores y tipografías" en celular: encabezado, qué encontramos, petición de captura, paleta copiable,
  tipografías, acciones y mini-plática.
- 20 entregables con 67 archivos: todos bajan del servidor (200, firmas PNG/JPG/PDF/HTML/TXT correctas).

## En proceso
- Fichas una por una (opciones de logo, Me gusta, Hazlo de nuevo, Después/Retomar, Descárgalo, copiar), mini-chat,
  landing y publicar, resumen y paquete, recarga, modo tranquilo. Luego panel 1100 × 720 y casos raros.

## Falta / bloqueado
- IA real: `ANTHROPIC_API_KEY` sigue vacía (16:50). Todo con IA simulada.
- El navegador de Deska no da capturas ("no disponible") y su modo celular deja el ancho en 980: uso un marco de
  390 × 844 dentro de la página y tomo las capturas con Chrome sin ventana (`tmp/H/foto.mjs`). La pestaña de Deska se
  reporta oculta: dentro del marco fuerzo `visibilityState = 'visible'` para que la app siga preguntando al servidor.

## Decisiones
- Puertos 8789 (servidor) y 5189 (interfaz). Temporales en `tmp/H/`.
