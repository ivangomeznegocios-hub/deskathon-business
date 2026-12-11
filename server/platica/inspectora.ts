/**
 * La Inspectora: ¿quedó bien este entregable antes de enseñárselo al dueño? Carril B.
 * Rúbrica por tipo (más la que mande la constructora en `resultado.inspeccion`), los datos confirmados
 * del negocio para cazar datos inventados, y la vista previa con sus imágenes (visión).
 * La columna hace una sola vuelta de corrección con las `correcciones`.
 */
import type { BloqueVista, TipoEntregable } from '../../shared/contrato';
import type { ParteIA, Veredicto } from '../ia/tipos';
import type { ContextoConstruccion, ResultadoConstruccion } from '../tipos';

/** Qué revisar en cada tipo de entregable, además de las reglas de siempre. */
export const RUBRICAS: Record<TipoEntregable, string> = {
  logo: 'Logo: el nombre se lee bien (también en chico), sin faltas; formas limpias, sin deformar; usa los colores de la marca; las versiones (color, blanco, ícono) son coherentes; nada que se parezca a una marca famosa.',
  paleta: 'Paleta: colores que combinan y van con el giro; el texto sobre el fondo se lee bien (buen contraste); nombres y usos claros.',
  manual_marca: 'Manual de marca: coincide con el logo, colores y letras vigentes; se entiende sin saber de diseño; sin texto cortado ni encimado.',
  textos_marca: 'Textos de marca: eslogan corto y memorable; descripciones con lo que de verdad vende; sin promesas ni datos inventados (años, premios, cifras); voz cálida, de tú.',
  pasos_registro: 'Pasos para registrar la marca: claros y en orden; enlace oficial del IMPI; sin prometer que el registro sale; se puede dejar para después.',
  plantillas: 'Plantillas: texto legible, colores y letras de la marca, espacio para foto; nada cortado.',
  recomendacion_redes: 'Recomendación de redes: de 1 a 4 redes con su porqué para ESTE negocio; nunca "todas"; razones concretas.',
  semana1: 'Semana 1 de redes: 7 publicaciones variadas (no repetidas), útiles para su cliente; textos cortos con llamado claro; hashtags relevantes; nada de precios, promociones, descuentos o fechas que el dueño no dio; imágenes legibles y con su marca.',
  perfiles_redes: 'Perfiles de redes: biografía dentro del límite de cada red (Instagram 150 caracteres), enlace correcto, datos de contacto solo si están confirmados.',
  usuario_sugerido: 'Usuario sugerido: corto, fácil de escribir, el mismo en todas; la disponibilidad dicha con honestidad ("parece libre", no "está libre").',
  historias_guiones: 'Historias y guiones: se pueden grabar con un celular, duración realista, escenas claras.',
  ficha_google: 'Ficha de Google: categoría correcta; descripción de hasta 750 caracteres, sin promociones; horario, teléfono y dirección SOLO si están confirmados.',
  tabla_correcciones: 'Tabla de correcciones: cada dato distinto sale de una fuente real y la corrección propuesta es la confirmada por el dueño.',
  respuestas_resenas: 'Respuestas a reseñas: una por reseña, personal (menciona lo que dijo el cliente), cálida, sin discutir ni prometer descuentos; sin datos inventados.',
  qr_resenas: 'QR para pedir reseñas: lleva a dejar una reseña del negocio correcto; mensaje corto y amable.',
  busquedas_objetivo: 'Búsquedas objetivo: frases que de verdad escribiría su cliente, con su ciudad si atiende en una zona.',
  texto_asistentes: 'Texto para asistentes de IA: preguntas frecuentes con respuestas SOLO con datos confirmados.',
  landing: 'Página: se entiende en 5 segundos qué vende y cómo pedir; botón de WhatsApp con el número confirmado (si no hay número, no inventarlo); cotizador SIN montos si el dueño no dio precios ("cotiza por WhatsApp"); se ve bien en celular; aviso de privacidad marcado como borrador; nada de testimonios ni reseñas inventadas.',
  liga_unica: 'Liga única: solo enlaces a perfiles confirmados del dueño; nombres claros; nada roto.',
  dominios: 'Dominios: 3 opciones cortas y fáciles de dictar; la disponibilidad dicha con honestidad ("parece libre").',
  anuncios: 'Anuncios: sin ofertas, precios ni descuentos inventados; público y presupuesto sugeridos razonables y dichos como sugerencia; no dice que ya se publicaron.',
};

const MAX_IMAGENES = 4;
const MAX_TEXTO = 14_000;

/** "/f/<id>/<nombre>" → id. */
function idDeArchivo(url: string | undefined | null): string | null {
  if (!url) return null;
  const m = /\/f\/([^/?#]+)\//.exec(url);
  return m ? m[1] : null;
}

/**
 * La vista previa en texto (lo que leería el dueño) + los ids de sus imágenes, con lo que dice cada una
 * (para que la Inspectora sepa qué está viendo; el logo en blanco va sobre fondo oscuro, etc.).
 */
export function vistaEnTexto(vista: BloqueVista[]): { texto: string; imagenes: string[]; descripciones: Record<string, string> } {
  const lineas: string[] = [];
  const imagenes: string[] = [];
  const descripciones: Record<string, string> = {};
  const agregarImagen = (url: string | undefined | null, descripcion?: string) => {
    const id = idDeArchivo(url);
    if (!id) return;
    if (!imagenes.includes(id)) imagenes.push(id);
    if (descripcion && !descripciones[id]) descripciones[id] = descripcion;
  };
  for (const b of vista) {
    switch (b.tipo) {
      case 'texto':
        lineas.push(`${b.titulo ? `[${b.titulo}] ` : ''}${b.texto}`);
        break;
      case 'aviso':
        lineas.push(`(aviso ${b.tono}) ${b.texto}`);
        break;
      case 'imagen':
        lineas.push(`[imagen: ${b.alt}]`);
        agregarImagen(b.url, b.alt);
        break;
      case 'galeria':
        for (const i of b.imagenes) {
          const fondo =
            i.fondo === 'oscuro'
              ? ' · se muestra sobre fondo oscuro (es clara sobre transparente: si la ves vacía o blanca, es normal)'
              : i.fondo === 'cuadros'
                ? ' · se muestra sobre cuadros (fondo transparente)'
                : '';
          lineas.push(`[imagen: ${i.alt}${i.pie ? ` — ${i.pie}` : ''}${fondo}]`);
          agregarImagen(i.url, `${i.alt}${i.pie ? ` — ${i.pie}` : ''}${fondo}`);
        }
        break;
      case 'opciones':
        lineas.push(`${b.pregunta}\n${b.opciones.map((o) => `- ${o.titulo}${o.descripcion ? `: ${o.descripcion}` : ''}`).join('\n')}`);
        for (const o of b.opciones) agregarImagen(o.imagenUrl, `Opción "${o.titulo}"`);
        break;
      case 'paleta':
        lineas.push(`Paleta: ${b.colores.map((c) => `${c.nombre} ${c.hex}${c.uso ? ` (${c.uso})` : ''}`).join(', ')}`);
        break;
      case 'tipografias':
        lineas.push(`Tipografías: ${b.fuentes.map((f) => `${f.rol}: ${f.familia}`).join(', ')}`);
        break;
      case 'publicaciones':
        for (const p of b.publicaciones) {
          lineas.push(`[${p.dia} · ${p.red}] ${p.texto} ${p.hashtags.map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' ')}`);
          agregarImagen(p.imagenUrl, `Publicación del ${p.dia} en ${p.red}`);
        }
        break;
      case 'calendario':
        lineas.push(`Calendario: ${b.dias.map((d) => `${d.dia} ${d.red}: ${d.titulo}`).join(' · ')}`);
        break;
      case 'guion':
        lineas.push(`Guion "${b.titulo}"${b.duracion ? ` (${b.duracion})` : ''}: ${b.escenas.map((e) => `${e.momento} — se ve: ${e.seVe}; se dice: ${e.seDice}`).join(' | ')}`);
        break;
      case 'tabla':
        lineas.push(`${b.titulo ? `${b.titulo}: ` : ''}${b.columnas.join(' | ')}\n${b.filas.map((f) => f.join(' | ')).join('\n')}`);
        break;
      case 'pasos':
        lineas.push(b.pasos.map((p, i) => `${i + 1}. ${p.titulo}${p.detalle ? `: ${p.detalle}` : ''}${p.enlace ? ` (${p.enlace.url})` : ''}`).join('\n'));
        break;
      case 'campos':
        lineas.push(b.campos.map((c) => `${c.etiqueta}: ${c.valor}`).join('\n'));
        break;
      case 'resenas':
        for (const r of b.resenas) lineas.push(`Reseña de ${r.autor} (${r.estrellas ?? '?'}★): "${r.texto}"\nRespuesta: ${r.respuesta}`);
        break;
      case 'qr':
        lineas.push(`QR que lleva a ${b.destino}${b.mensaje ? ` · mensaje: ${b.mensaje}` : ''}`);
        agregarImagen(b.imagenUrl, `Código QR que lleva a ${b.destino}`);
        break;
      case 'sitio':
        lineas.push(`[página: ${b.url}]`);
        break;
      case 'anuncio':
        lineas.push(`Anuncio ${b.plataforma}: ${b.titular} — ${b.texto}${b.boton ? ` [${b.boton}]` : ''}${b.publico ? ` · público: ${b.publico}` : ''}${b.presupuesto ? ` · presupuesto: ${b.presupuesto}` : ''}`);
        agregarImagen(b.imagenUrl, `Imagen del anuncio de ${b.plataforma}`);
        break;
      case 'archivo':
        lineas.push(`[archivo: ${b.archivo.nombre}]`);
        if (b.archivo.mime.startsWith('image/')) agregarImagen(b.archivo.url, `Archivo ${b.archivo.nombre}`);
        break;
      case 'enlace':
        lineas.push(`${b.texto}: ${b.url}`);
        break;
    }
  }
  return { texto: lineas.join('\n'), imagenes, descripciones };
}

/** Lo confirmado del negocio: con esto la Inspectora caza lo inventado. */
export function datosConfirmados(ctx: ContextoConstruccion): string {
  const n = ctx.negocio;
  const p = n.perfil ?? {};
  const productos = (p.productos ?? []).map((x) => `${x.nombre}${x.precio ? ` (${x.precio})` : ' (sin precio)'}`).join('; ');
  const lineas = [
    `Nombre: ${n.nombre ?? '(sin dato)'} · Giro: ${n.giro ?? '(sin dato)'} · Ciudad: ${n.ciudad ?? '(sin dato)'}`,
    `WhatsApp: ${n.whatsapp ?? '(NO hay: no debe aparecer ningún número)'} · Teléfono: ${p.telefono ?? '(sin dato)'} · Correo: ${p.correo ?? '(sin dato)'}`,
    `Dirección: ${p.direccion ?? '(sin dato)'} · Horario: ${p.horario ?? '(sin dato)'}`,
    `Qué vende: ${p.queVende ?? '(sin dato)'} · Público: ${p.publico ?? '(sin dato)'}`,
    `Productos y precios confirmados: ${productos || '(ninguno: no debe haber precios)'}`,
    `Marca: ${ctx.kit.nombre} · colores ${Object.entries(ctx.kit.colores).map(([k, v]) => `${k} ${v}`).join(', ')} · letras ${ctx.kit.tipografias.titulos}/${ctx.kit.tipografias.cuerpo}${ctx.kit.eslogan ? ` · eslogan "${ctx.kit.eslogan}"` : ''}`,
    `Perfiles confirmados: ${ctx.activos.map((a) => `${a.tipo} ${a.url}`).join(' · ') || '(ninguno)'}`,
  ];
  const hallazgos = ctx.hallazgos.map((h) => `- (${h.semaforo}) ${h.resumen}`).join('\n');
  return `${lineas.join('\n')}${hallazgos ? `\nLo que encontró la revisión (lo que la solución debe resolver):\n${hallazgos}` : ''}`;
}

export async function inspeccionar(e: { ctx: ContextoConstruccion; resultado: ResultadoConstruccion }): Promise<Veredicto> {
  const { ctx, resultado } = e;
  const propia = resultado.inspeccion?.rubrica?.trim();
  const rubrica = [
    `Entregable: ${resultado.titulo ?? ctx.tipo} (${ctx.tipo}) para "${ctx.negocio.nombre ?? 'el negocio'}".`,
    RUBRICAS[ctx.tipo] ?? '',
    propia ? `Además, quien lo construyó pide revisar:\n${propia}` : '',
    ctx.instruccion ? `El dueño pidió este ajuste (debe notarse): ${ctx.instruccion}` : '',
    `Datos confirmados del negocio (todo lo que no esté aquí ni en la revisión es inventado):\n${datosConfirmados(ctx)}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const material: ParteIA[] = [];
  if (resultado.inspeccion?.material?.length) {
    material.push(...resultado.inspeccion.material);
  } else {
    const { texto, imagenes, descripciones } = vistaEnTexto(resultado.vista ?? []);
    material.push({ tipo: 'texto', texto: `Vista previa (lo que verá el dueño):\n${texto || '(sin texto)'}`.slice(0, MAX_TEXTO) });
    const ids = [...imagenes];
    for (const a of resultado.archivos ?? []) if (a.mime.startsWith('image/') && !ids.includes(a.id)) ids.push(a.id);
    if (resultado.miniatura && !ids.includes(resultado.miniatura.id)) ids.push(resultado.miniatura.id);
    let n = 0;
    for (const id of ids.slice(0, MAX_IMAGENES)) {
      try {
        const archivo = await ctx.archivos.leer(id);
        if (archivo && /^image\/(png|jpeg|jpg|gif|webp)$/i.test(archivo.mime)) {
          n++;
          material.push({ tipo: 'texto', texto: `Imagen ${n} (${archivo.nombre})${descripciones[id] ? `: ${descripciones[id]}` : ''}` });
          material.push({ tipo: 'imagen', bytes: archivo.bytes, mime: archivo.mime });
        }
      } catch {
        /* sin esa imagen sigue con lo demás */
      }
    }
  }
  if (resultado.contenido !== undefined && resultado.contenido !== null) {
    let contenido = '';
    try {
      contenido = JSON.stringify(resultado.contenido);
    } catch {
      contenido = String(resultado.contenido);
    }
    if (contenido.length > 2) material.push({ tipo: 'texto', texto: `Contenido completo (datos con los que se armó):\n${contenido.slice(0, MAX_TEXTO)}` });
  }

  return ctx.ia.juzgar({
    rubrica,
    material,
    limite: ctx.limite - 15_000,
    etiqueta: `inspectora:${ctx.tipo}`,
    simulado: { aprobado: true, calificacion: 9, correcciones: [] },
  });
}
