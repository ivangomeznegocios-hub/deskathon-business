/**
 * El cotizador entregado de tres formas (punto 23 del dueño): usarlo en la página que le hicimos, insertarlo en su
 * propia página (código listo para copiar y pegar) o que una persona de Punto Empresarios lo haga por él (solo si
 * hay contacto del asesor). Y se puede probar en la vista previa como si fuera su cliente.
 * Nunca se inventa un precio: sin su lista de precios, el cotizador arma una solicitud sin monto.
 * Funciones puras (cotizador.test.ts).
 */
import type { BloqueVista } from '../../../shared/contrato';
import type { Canal } from './textos';

export type ModoCotizador = 'pedido' | 'informes' | 'cita' | 'cotizar';

/** Contacto del asesor (las mismas variables de entorno que usa el cierre del resumen). Solo https. */
export function contactoAsesorPagina(env: Record<string, string | undefined> = process.env): { texto: string; url: string } | null {
  const url = env.ASESOR_URL?.trim();
  if (!url || !/^https:\/\/[^\s"'<>]+$/i.test(url)) return null;
  return { texto: env.ASESOR_TEXTO?.trim() || 'Hablar con un asesor de Punto Empresarios', url };
}

/* ───────────── Escuelas: "pide informes", no "cotiza" ───────────── */

const A_INFORMES: [RegExp, string][] = [
  [/¿C[oó]mo pido (?:mi|una) cotizaci[oó]n\?/g, '¿Cómo pido informes?'],
  [/\b([Tt]e )?respondemos con tu cotizaci[oó]n/g, '$1mandamos la información'],
  [/\bte damos tu cotizaci[oó]n/g, 'te damos informes'],
  [/\bjunto con tu cotizaci[oó]n/g, 'junto con la información'],
  [/\bSolicitar cotizaci[oó]n\b/g, 'Solicitar informes'],
  [/\bPide tu cotizaci[oó]n\b/g, 'Pide informes'],
  [/\bpide tu cotizaci[oó]n\b/g, 'pide informes'],
  [/\bArma tu cotizaci[oó]n\b/g, 'Pide informes'],
  [/\bCotiza por WhatsApp\b/g, 'Pide informes por WhatsApp'],
  [/\bcotiza por WhatsApp\b/g, 'pide informes por WhatsApp'],
  [/\bCotiza tu\b/g, 'Pregunta por tu'],
  [/\bMe gustar[ií]a cotizar\b/g, 'Me gustaría pedir informes'],
  [/\bOpciones para tu cotizaci[oó]n\b/g, 'Opciones para pedir informes'],
  [/¿Qu[eé] te gustar[ií]a cotizar\?/g, '¿Qué curso te interesa?'],
  [/\bpedir una cotizaci[oó]n\b/g, 'pedir informes'],
  [/\bprepararte una cotizaci[oó]n\b/g, 'darte informes'],
  [/\blo que quieres cotizar\b/g, 'lo que te interesa'],
  [/\btu cotizaci[oó]n\b/g, 'la información'],
];

/** Cambia el lenguaje de cotización por el de informes (solo frases conocidas; lo demás queda igual). */
export function aInformes(texto: string): string {
  let t = texto;
  for (const [re, por] of A_INFORMES) t = t.replace(re, por);
  return t;
}

/** Aplica `aInformes` a todos los textos de un objeto (no toca direcciones, ids ni números). */
export function contenidoAInformes<T>(valor: T): T {
  const pasar = (v: unknown, clave: string): unknown => {
    if (typeof v === 'string') return /url|href|id$|^id|slug|whatsapp|telefono|correo|imagen|svg/i.test(clave) ? v : aInformes(v);
    if (Array.isArray(v)) return v.map((x) => pasar(x, clave));
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, pasar(x, k)]));
    return v;
  };
  return pasar(valor, '') as T;
}

function escaparAtributo(t: string): string {
  return t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Código para pegar en cualquier página que permita "insertar HTML". Solo un marco con la dirección del cotizador. */
export function codigoInsertarCotizador(url: string, nombre: string, modo: ModoCotizador = 'cotizar'): string {
  const que = modo === 'pedido' ? 'Haz tu pedido' : modo === 'informes' ? 'Pide informes' : modo === 'cita' ? 'Agenda tu cita' : 'Cotiza';
  return `<iframe src="${escaparAtributo(url)}" title="${escaparAtributo(`${que} con ${nombre}`)}" loading="lazy" style="width:100%;max-width:1000px;height:1150px;border:0;border-radius:16px;display:block;margin:0 auto"></iframe>`;
}

export interface DatosBloquesCotizador {
  /** Dirección pública del cotizador solo (`/s/<slug>/cotizador`, completa). */
  urlCotizador: string;
  /** Vista previa privada del cotizador (`/s/borrador/<id>/cotizador`). */
  urlVistaPrevia: string;
  nombre: string;
  /** Hay precios que el dueño confirmó: el cotizador da una referencia con ellos. */
  conPrecios: boolean;
  canal: Canal;
  modo: ModoCotizador;
  asesor: { texto: string; url: string } | null;
}

export function bloquesCotizador(d: DatosBloquesCotizador): BloqueVista[] {
  const nombreCot = d.modo === 'pedido' ? 'tu formulario de pedidos' : d.modo === 'informes' ? 'tu formulario de informes' : d.modo === 'cita' ? 'tu formulario de citas' : 'tu cotizador';
  const Nombre = nombreCot.charAt(0).toUpperCase() + nombreCot.slice(1);
  const bloques: BloqueVista[] = [
    { tipo: 'sitio', titulo: `Prueba ${nombreCot} como si fueras tu cliente`, url: d.urlVistaPrevia, alto: 640 },
    d.conPrecios
      ? {
          tipo: 'aviso',
          tono: 'bien',
          texto: 'Da un precio de referencia solo con los precios que tú nos diste, y aclara que el precio final lo confirmas tú.',
        }
      : {
          tipo: 'aviso',
          tono: 'info',
          texto:
            d.modo === 'informes'
              ? 'No inventamos costos: llega una solicitud clara con lo que quiere aprender y tú contestas con la información. Si me pasas tus costos en el chat, los agrego.'
              : d.modo === 'cita'
                ? 'No inventamos precios: llega una solicitud de cita clara y tú confirmas el día, la hora y el costo. Si me pasas tus precios en el chat, los agrego.'
                : 'Sin tu lista de precios no inventamos montos: llega una solicitud clara y tú contestas con tu precio. Si me pasas tus precios en el chat, los agrego.',
        },
  ];

  const pasos: { titulo: string; detalle?: string; enlace?: { texto: string; url: string } }[] = [
    {
      titulo: 'Úsalo en la página que te hicimos',
      detalle: 'Ya viene adentro: en cuanto la publiques, tus clientes lo usan ahí mismo y el mensaje te llega listo.',
    },
    {
      titulo: 'Ponlo en tu propia página',
      detalle:
        'Copia el código de abajo y pégalo donde tu página te deje "insertar código" o "HTML" (Wix, WordPress, Shopify y casi todas lo tienen). Funciona en cuanto publiques tu página con nosotros.',
    },
  ];
  if (d.asesor) {
    pasos.push({
      titulo: 'Que una persona lo haga por ti',
      detalle: 'Una persona de Punto Empresarios lo pone en tu página contigo.',
      enlace: { texto: d.asesor.texto, url: d.asesor.url },
    });
  }
  bloques.push({ tipo: 'pasos', titulo: `${Nombre}, como te acomode`, pasos });
  bloques.push({ tipo: 'texto', titulo: 'Código para pegar en tu página', texto: codigoInsertarCotizador(d.urlCotizador, d.nombre, d.modo), copiable: true });
  if (d.canal === 'ninguno') {
    bloques.push({
      tipo: 'aviso',
      tono: 'riesgo',
      texto: 'Antes de publicarlo dame tu WhatsApp, tu correo o tu teléfono: sin eso, tus clientes arman su solicitud pero no tienen a dónde mandártela.',
    });
  }
  return bloques;
}
