/**
 * PROVISIONALES · lo que usa la columna mientras un carril no entrega su pieza.
 *
 * Regla: con IA real, un provisional NUNCA inventa. Si no hay quién revise, la cámara queda en gris; si no
 * hay quién construya, la cámara se deja para después. Los datos de demostración ("Dulce Lupita") solo
 * salen con la IA simulada (sin llave), para poder recorrer todo sin costo.
 *
 * Dueño: coordinador.
 */
import { elementoDe } from '../shared/catalogo';
import type { ClaveRama, TipoEntregable } from '../shared/contrato';
import * as D from '../shared/ejemplo';
import { USO_CERO } from './ia/tipos';
import { leerFila, mutar, nucleo } from './nucleo';
import { orquesta } from './orquesta';
import type { Constructora, DecisionHormiga, Platica, Revisora } from './tipos';

const esperar = (ms: number) => new Promise<void>((listo) => setTimeout(listo, ms));
const PASO = () => Math.max(0, Number(process.env.PAUSA_SIMULADA_MS ?? 700));

/* ───────────── Revisión ───────────── */

/** Sin llave: resultados del negocio de ejemplo, con su evidencia. Con llave: todo en gris, sin inventar. */
export const revisoraProvisional: Revisora = async (ctx) => {
  for (const c of ctx.camaras) {
    const demo = D.REVISION_DEMO[c.clave];
    if (ctx.ia.modo !== 'simulada' || !demo) {
      await ctx.cerrarCamara(c.clave, { semaforo: 'gris', porque: 'Esta revisión todavía no está lista. Si me mandas una captura, la reviso.' });
      continue;
    }
    await ctx.camaraEnTurno(c.clave, demo.revisando);
    await esperar(PASO());
    if (demo.evidencia.url) ctx.fuenteLeida(demo.evidencia.url);
    await ctx.guardarHallazgo({ camara: c.clave, resumen: demo.porque, semaforo: demo.semaforo, evidencias: [{ tipo: demo.evidencia.tipo, fuente: demo.evidencia.fuente, url: demo.evidencia.url, cita: demo.evidencia.cita }] });
    await ctx.cerrarCamara(c.clave, { semaforo: demo.semaforo, porque: demo.porque });
  }
};

/* ───────────── Construcción ───────────── */

/** Solo sin llave: la vista de ejemplo de ese tipo de entregable. Con llave no hay provisional. */
export function constructoraProvisional(tipo: TipoEntregable): Constructora | null {
  if (process.env.ANTHROPIC_API_KEY && process.env.IA_SIMULADA !== '1') return null;
  return async (ctx) => {
    await ctx.avance(D.etiquetaConstruyendo(ctx.camara.clave), 0.3);
    await esperar(PASO() * 2);
    const demo = D.entregableDemo(tipo, ctx.version);
    const vista = ctx.opcionElegida ? demo.vista.map((b) => (b.tipo === 'opciones' ? { ...b, elegida: ctx.opcionElegida } : b)) : demo.vista;
    return { contenido: { demo: true, tipo, instruccion: ctx.instruccion }, vista, archivos: [], salidas: demo.salidas };
  };
}

/* ───────────── Plática ───────────── */

const PREGUNTAS: { clave: string; texto: string; botones: string[] }[] = [
  { clave: 'atencion', texto: '¿Dónde atiendes a tus clientes?', botones: ['En mi local', 'A domicilio', 'Solo en línea'] },
  { clave: 'pagina', texto: '¿Tienes página web?', botones: ['Sí tengo', 'No tengo todavía', 'No sé'] },
  { clave: 'registro', texto: '¿Tu marca está registrada?', botones: ['Sí', 'No', 'No sé'] },
  { clave: 'whatsapp', texto: '¿A qué número de WhatsApp te escriben tus clientes? Si prefieres, lo vemos después.', botones: ['Después'] },
];

function nombreDeLaFrase(frase: string): string | null {
  const m = /se llama(?:n)?\s+["“]?([^".,;\n”]{2,40})/i.exec(frase) ?? /(?:mi negocio es|somos|soy)\s+["“]?([^".,;\n”]{2,40})/i.exec(frase);
  return m ? m[1].trim() : null;
}

/** Guion fijo de la Gerenta. Lo reemplaza el carril B; sirve para recorrer todo sin IA. */
const turnoGerenta: Platica['turnoGerenta'] = async (trabajo) => {
  const id = trabajo.negocioId;
  const fila = await leerFila(id);
  if (!fila) return;
  const hilo = fila.estado.mensajes.filter((m) => m.hilo === 'gerenta');
  const ultimo = hilo[hilo.length - 1];
  const paso = fila.interno.pasoPlatica ?? 0;

  if (fila.estado.negocio.etapa !== 'platica') {
    if (ultimo?.autor === 'dueno') {
      await nucleo.actividad(id, 'gerenta', 'Anotando…');
      await esperar(PASO());
      await nucleo.decir(id, 'gerenta', { texto: 'Anotado. Si es un tema de ventas, cobros o legal, lo dejo en la lista para tu asesor.' });
    }
    return;
  }

  if (paso === 0) {
    const nombre = nombreDeLaFrase(fila.estado.negocio.frase);
    if (nombre) await nucleo.actualizarNegocio(id, { nombre });
    await nucleo.decir(id, 'gerenta', { texto: '¡Perfecto, buenísimo! Dame un momento, voy a buscarte en internet.' });
    await nucleo.actividad(id, 'gerenta', 'Buscándote en internet…');
    await esperar(PASO() * 2);
  } else if (ultimo?.autor !== 'dueno') {
    return; // nada nuevo que contestar
  } else {
    const anterior = PREGUNTAS[paso - 1];
    const respuesta = ultimo.texto.trim();
    if (anterior?.clave === 'atencion') {
      const enLinea = /l[ií]nea/i.test(respuesta);
      await nucleo.actualizarNegocio(id, { tipo: enLinea ? 'en_linea' : 'fisico' });
      await nucleo.guardarPerfil(id, { atiendeEnZona: !enLinea });
    } else if (anterior?.clave === 'registro') {
      await nucleo.guardarPerfil(id, { marcaRegistrada: /^s[ií]/i.test(respuesta) ? 'si' : /^no$/i.test(respuesta) ? 'no' : 'no_se' });
    } else if (anterior?.clave === 'whatsapp') {
      const digitos = respuesta.replace(/\D/g, '');
      if (digitos.length >= 10) await nucleo.actualizarNegocio(id, { whatsapp: digitos.length === 10 ? `52${digitos}` : digitos });
    } else if (anterior?.clave === 'pagina') {
      await nucleo.guardarPerfil(id, { notas: { tienePagina: respuesta } });
    }
    await nucleo.actividad(id, 'gerenta', 'Anotando tu respuesta…');
    await esperar(PASO());
  }

  const siguiente = PREGUNTAS[paso];
  await mutar(id, (m) => {
    m.interno.pasoPlatica = paso + 1;
  });
  if (siguiente) {
    await nucleo.decir(id, 'gerenta', { texto: siguiente.texto, botones: siguiente.botones.map((t) => ({ valor: t, texto: t })) });
    return;
  }

  await nucleo.decir(id, 'gerenta', { texto: D.CIERRE_PLATICA_DEMO });
  const actual = await leerFila(id);
  const enZona = !!actual?.perfil.atiendeEnZona;
  const decisiones: DecisionHormiga[] = [
    { hormiga: 'marca', activar: true, motivo: 'Para que tu negocio se vea igual de bien en todos lados.' },
    { hormiga: 'redes', activar: true, motivo: 'Para que te vean y te escriban más seguido.' },
    { hormiga: 'visibilidad', activar: true, motivo: enZona ? 'Atiendes en un lugar: que te encuentren en Google es clave.' : 'Para que aparezcas cuando buscan lo que vendes.' },
    { hormiga: 'infraestructura', activar: true, motivo: 'Para que tengas una página donde te pidan y te escriban.' },
    { hormiga: 'publicidad', activar: false, motivo: 'Hoy no llamamos a Publicidad: primero los cimientos. Cuando tu página esté lista, anunciarte sí va a rendir.' },
  ];
  await orquesta.activarHormigas(id, decisiones);
};

/** Mini-chat provisional: acusa de recibido y, si llegó una captura para una cámara detenida, la manda a revisar. */
const turnoHormiga: Platica['turnoHormiga'] = async (trabajo) => {
  const id = trabajo.negocioId;
  const hormiga = trabajo.hormiga as ClaveRama | null;
  const fila = await leerFila(id);
  if (!fila || !hormiga) return;
  const hilo = fila.estado.mensajes.filter((m) => m.hilo === hormiga);
  const ultimo = hilo[hilo.length - 1];
  if (!ultimo || ultimo.autor !== 'dueno') return;
  await nucleo.actividad(id, hormiga, 'Leyendo tu mensaje…');
  await esperar(PASO());

  const camara = ultimo.camaraId ? fila.estado.camaras.find((c) => c.id === ultimo.camaraId) : fila.estado.camaras.find((c) => c.hormiga === hormiga && c.necesita);
  if (camara?.necesita && ultimo.adjuntos.length > 0) {
    await nucleo.decir(id, hormiga, { texto: '¡Gracias! Con eso ya puedo revisarlo. Dame un momento.', camaraId: camara.id });
    await orquesta.solicitarRevision(id, hormiga, { camaras: [camara.clave], capturas: ultimo.adjuntos.map((a) => a.id) });
    return;
  }
  const conSolucion = camara?.entregableId && elementoDe(camara.clave)?.solucion;
  await nucleo.decir(id, hormiga, {
    texto: conSolucion ? '¡Va! Lo tomo en cuenta. Si quieres que lo rehaga con eso, toca "Hazlo de nuevo" y te lo dejo listo.' : '¡Va! Lo tomo en cuenta.',
    camaraId: camara?.id ?? null,
  });
};

const cerrarResumen: Platica['cerrarResumen'] = async (trabajo) => {
  const url = process.env.ASESOR_URL?.trim();
  const texto = process.env.ASESOR_TEXTO?.trim() || 'Hablar con un asesor de Punto Empresarios';
  await nucleo.cerrarResumen(trabajo.negocioId, {
    texto: 'Ya quedó lo principal. Empieza por lo que marcamos con el número 1: es lo que más rápido se nota.',
    contactoAsesor: url ? { texto, url } : null,
  });
};

export const platicaProvisional: Platica = {
  turnoGerenta,
  turnoHormiga,
  cerrarResumen,
  async inspeccionar() {
    return { aprobado: true, calificacion: 8, correcciones: [], uso: USO_CERO };
  },
};
