/**
 * "Programar revisión mensual": un evento de calendario (.ics) que se arma en el navegador.
 * Lleva el nombre del negocio, un recordatorio y, en la web publicada, la liga privada para volver a él
 * (H-31: desde otro celular el dueño no tenía cómo regresar). Nada más del negocio.
 * Funciones puras: ics.test.ts.
 */

/** Texto escapado para iCalendar (RFC 5545 §3.3.11). */
export function escaparIcs(texto: string): string {
  return texto
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

/** Corta líneas de más de 75 bytes (UTF-8) con CRLF + espacio, sin partir letras. */
export function doblarLinea(linea: string): string {
  const codificador = new TextEncoder();
  const partes: string[] = [];
  let actual = '';
  let bytes = 0;
  for (const letra of linea) {
    const largo = codificador.encode(letra).length;
    const limite = partes.length === 0 ? 75 : 74;
    if (bytes + largo > limite) {
      partes.push(actual);
      actual = '';
      bytes = 0;
    }
    actual += letra;
    bytes += largo;
  }
  partes.push(actual);
  return partes.join('\r\n ');
}

const dos = (n: number) => String(n).padStart(2, '0');

/** "20270111T100000" (hora local, sin zona: el calendario la toma en la hora de quien lo abre). */
export function fechaLocalIcs(d: Date): string {
  return `${d.getFullYear()}${dos(d.getMonth() + 1)}${dos(d.getDate())}T${dos(d.getHours())}${dos(d.getMinutes())}00`;
}

/** "20261211T150000Z". */
export function fechaUtcIcs(d: Date): string {
  return `${d.getUTCFullYear()}${dos(d.getUTCMonth() + 1)}${dos(d.getUTCDate())}T${dos(d.getUTCHours())}${dos(d.getUTCMinutes())}${dos(d.getUTCSeconds())}Z`;
}

/**
 * Primera revisión: el mismo día del mes siguiente a las 10:00 (o el último día si ese mes es más
 * corto). Si cae en fin de semana, se pasa al lunes.
 */
export function primeraRevision(hoy: Date): Date {
  const mes = hoy.getMonth() + 1;
  const ultimoDia = new Date(hoy.getFullYear(), mes + 1, 0).getDate();
  const d = new Date(hoy.getFullYear(), mes, Math.min(hoy.getDate(), ultimoDia), 10, 0, 0, 0);
  if (d.getDay() === 6) d.setDate(d.getDate() + 2);
  else if (d.getDay() === 0) d.setDate(d.getDate() + 1);
  return d;
}

interface DatosRevision {
  negocio: string;
  hoy?: Date;
  /** Para el UID; cualquier texto único. */
  unico?: string;
  /** Liga para volver a entrar a este negocio (opcional: solo en la web publicada). */
  direccion?: string | null;
}

export function calendarioRevision({ negocio, hoy = new Date(), unico, direccion }: DatosRevision): string {
  const inicio = primeraRevision(hoy);
  const fin = new Date(inicio.getTime() + 30 * 60 * 1000);
  const nombre = negocio.trim() || 'tu negocio';
  const descripcion = [
    `Toca revisar cómo va ${nombre} en internet.`,
    'Abre DeskANT y toca "Resumen" para ver tu calificación y lo que conviene hacer este mes.',
    ...(direccion ? [`Tu negocio (liga privada, no la compartas): ${direccion}`] : []),
    'DeskANT de Punto Empresarios Club.',
  ].join('\n');
  const lineas = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Punto Empresarios Club//DeskANT//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${unico ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`}@deskant`,
    `DTSTAMP:${fechaUtcIcs(hoy)}`,
    `DTSTART:${fechaLocalIcs(inicio)}`,
    `DTEND:${fechaLocalIcs(fin)}`,
    'RRULE:FREQ=MONTHLY;COUNT=12',
    `SUMMARY:${escaparIcs(`Revisión mensual de ${nombre} con DeskANT`)}`,
    `DESCRIPTION:${escaparIcs(descripcion)}`,
    ...(direccion ? [`URL:${direccion}`] : []),
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:-PT30M',
    `DESCRIPTION:${escaparIcs(`Revisión mensual de ${nombre}`)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return `${lineas.map(doblarLinea).join('\r\n')}\r\n`;
}
