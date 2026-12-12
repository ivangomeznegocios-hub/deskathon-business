/**
 * "Programar mi próxima revisión": la fecha (en 7 días, 15 días o un mes) y los enlaces para agregarla al
 * calendario del dueño. No mandamos recordatorios solos: la fecha queda en DeskANT y en su calendario si la
 * agrega. Funciones puras (seguimiento.test.ts); la memoria vive en Resumen.tsx.
 */

export type Plazo = 7 | 15 | 30;

export const PLAZOS: { dias: Plazo; texto: string }[] = [
  { dias: 7, texto: 'En 7 días' },
  { dias: 15, texto: 'En 15 días' },
  { dias: 30, texto: 'En un mes' },
];

const dos = (n: number) => String(n).padStart(2, '0');

/** "2026-12-18" (fecha local, sin hora). Un mes = el mismo día del mes siguiente (o el último si no existe). */
export function fechaRevision(desde: Date, dias: Plazo): string {
  const d = new Date(desde.getFullYear(), desde.getMonth(), desde.getDate());
  if (dias === 30) {
    const dia = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + 1);
    const ultimo = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(dia, ultimo));
  } else d.setDate(d.getDate() + dias);
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}

/** Acepta "2026-12-18" o una fecha completa; devuelve "2026-12-18" o null. */
export function normalizarFecha(valor: string | null | undefined): string | null {
  if (!valor) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor.trim());
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (Number.isNaN(d.getTime()) || d.getMonth() !== Number(m[2]) - 1) return null;
  return `${m[1]}-${m[2]}-${m[3]}`;
}

const LARGA = new Intl.DateTimeFormat('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });

/** "viernes 18 de diciembre". */
export function fechaLarga(fecha: string): string {
  const f = normalizarFecha(fecha);
  if (!f) return fecha;
  const [a, m, d] = f.split('-').map(Number) as [number, number, number];
  return LARGA.format(new Date(a, m - 1, d)).replace(',', '');
}

/** Días que faltan (0 = hoy; negativo = ya pasó). */
export function diasQueFaltan(fecha: string, hoy: Date): number | null {
  const f = normalizarFecha(fecha);
  if (!f) return null;
  const [a, m, d] = f.split('-').map(Number) as [number, number, number];
  const inicio = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).getTime();
  return Math.round((new Date(a, m - 1, d).getTime() - inicio) / 86_400_000);
}

function diaSiguiente(fecha: string): string {
  const [a, m, d] = fecha.split('-').map(Number) as [number, number, number];
  const x = new Date(a, m - 1, d + 1);
  return `${x.getFullYear()}-${dos(x.getMonth() + 1)}-${dos(x.getDate())}`;
}

export interface DatosEvento {
  negocio: string;
  /** "2026-12-18". */
  fecha: string;
  /** Liga privada para volver a su negocio, si la hay. */
  liga: string | null;
}

export function tituloEvento(negocio: string): string {
  return `Revisión de ${negocio} con mis hormiguitas`;
}

export function detalleEvento({ negocio, liga }: DatosEvento): string {
  const partes = [
    `Hoy toca revisar cómo va ${negocio} en internet.`,
    'Abre DeskANT y pídele a tus hormiguitas lo que haga falta.',
  ];
  if (liga) partes.push(`Tu liga privada (no la compartas): ${liga}`);
  return partes.join('\n');
}

/** Evento de día completo en Google Calendar (se abre con plataforma.abrirEnlace). */
export function enlaceGoogle(e: DatosEvento): string {
  const f = normalizarFecha(e.fecha) ?? e.fecha;
  const p = new URLSearchParams({
    action: 'TEMPLATE',
    text: tituloEvento(e.negocio),
    dates: `${f.replace(/-/g, '')}/${diaSiguiente(f).replace(/-/g, '')}`,
    details: detalleEvento(e),
  });
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}

/** Evento de día completo en Outlook. */
export function enlaceOutlook(e: DatosEvento): string {
  const f = normalizarFecha(e.fecha) ?? e.fecha;
  const p = new URLSearchParams({
    path: '/calendar/action/compose',
    rru: 'addevent',
    subject: tituloEvento(e.negocio),
    startdt: f,
    enddt: diaSiguiente(f),
    allday: 'true',
    body: detalleEvento(e),
  });
  return `https://outlook.live.com/calendar/0/deeplink/compose?${p.toString()}`;
}

/** Clave de la memoria local mientras el servidor no guarda la fecha (acuerdo F). */
export const claveMemoria = (negocioId: string) => `proxima-revision:${negocioId}`;
