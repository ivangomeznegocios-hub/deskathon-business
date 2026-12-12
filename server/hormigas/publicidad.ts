/**
 * HORMIGUITA DE PUBLICIDAD (P1, versión reducida) · ¿se anuncia hoy? y ¿dónde le conviene anunciarse?
 * Revisa la biblioteca pública de anuncios de Meta (Facebook e Instagram) de su página confirmada y, si no se
 * puede, se lo pregunta al dueño con botones. Carril C.
 */
import type { BotonRapido } from '../../shared/contrato';
import type { Revisora } from '../tipos';
import { anunciosActivos, bibliotecaAnunciosUrl, usuarioDeUrl, type AnunciosLeidos, type LecturaPerfilAmplia } from '../herramientas/apify';
import type { LecturaPaginaAmplia } from '../herramientas/pagina';
import { conTope, fechaCorta } from '../herramientas/red';
import { correrRevisora, ev, seguro, type DefinicionRevisora, type Dictamen, type Revision } from './comun';
import { activosDe, asegurarSitio, esDelHilo } from './lecturas';
import { redesSugeridas } from './redes';

interface DatosPublicidad {
  sitio: LecturaPaginaAmplia | null;
  anuncios: AnunciosLeidos | null;
  motivo: string | null;
  /** Lo que dijo el dueño, si ya lo dijo. */
  respuesta: 'si' | 'no' | 'antes' | null;
  paginaFacebook: string | null;
}

const datos = new WeakMap<Revision, DatosPublicidad>();

const FRASES: Record<string, string> = {
  'publicidad.anuncios': 'Buscando tus anuncios…',
  'publicidad.meta': 'Viendo Facebook e Instagram…',
  'publicidad.google': 'Viendo tus anuncios de Google…',
};

/** Punto 24: Publicidad en tres habitaciones (la de "dónde te conviene", la de Meta y la de Google). */
const CAMARAS_PUBLICIDAD = ['publicidad.anuncios', 'publicidad.meta', 'publicidad.google'] as const;

const BOTONES: BotonRapido[] = [
  { valor: 'anuncios_si', texto: 'Sí, ahorita sí' },
  { valor: 'anuncios_no', texto: 'No' },
  { valor: 'anuncios_antes', texto: 'Antes sí, ya no' },
];

const PREGUNTA = '¿Hoy pagas anuncios en internet (Facebook, Instagram, Google o TikTok)?';

/** Respuesta del dueño: anotada en notas desde el chat ("anuncios": "si" | "no" | "antes"…). */
function respuestaAnuncios(r: Revision): 'si' | 'no' | 'antes' | null {
  const nota = Object.entries(r.ctx.negocio.perfil.notas ?? {}).find(([k]) => /anuncio|publicidad|ads\b|pauta/i.test(k))?.[1];
  if (!nota) return null;
  const v = nota.toLowerCase().trim();
  if (/antes|ya no|anuncios_antes/.test(v)) return 'antes';
  if (/^s[ií]\b|anuncios_si|ahorita s/.test(v)) return 'si';
  if (/^no\b|anuncios_no|nunca/.test(v)) return 'no';
  return null;
}

function lista(xs: string[]): string {
  return xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`;
}

/** Dónde le conviene anunciarse, según su tipo de negocio. */
export function dondeAnunciarse(r: Revision): { donde: string; porque: string } {
  const n = r.ctx.negocio;
  const sug = redesSugeridas({ ...n, queVende: n.perfil.queVende ?? null });
  if (sug.tipo === 'servicio a empresas' || sug.tipo === 'maquila o manufactura') {
    return { donde: 'Google (anuncios en búsquedas)', porque: 'las empresas buscan proveedores en Google cuando ya necesitan comprar' };
  }
  if (sug.tipo === 'producto en línea' || sug.tipo === 'hecho a pedido') {
    return { donde: 'Instagram y Facebook (Meta), y después Google', porque: 'tus productos se venden por los ojos y Meta deja mostrarlos a quien le interesa, en todo el país' };
  }
  return { donde: `Facebook e Instagram (Meta), solo cerca de ${n.ciudad ?? 'tu negocio'}`, porque: 'con poco dinero llegas a gente de tu zona, que es la que te puede comprar' };
}

async function leer(r: Revision): Promise<void> {
  const d: DatosPublicidad = { sitio: null, anuncios: null, motivo: null, respuesta: respuestaAnuncios(r), paginaFacebook: null };
  datos.set(r, d);
  // Su página de Facebook: la confirmada; si no hay, la que enlaza su página (por eso a veces espera a la página).
  const pagina = seguro(r, 'Página', () => asegurarSitio(r, { velocidad: false }), { activo: null, lectura: null });
  const leerAnuncios = async (): Promise<{ lectura: AnunciosLeidos | null; motivo: string | null }> => {
    let fb = activosDe(r, 'facebook').find((a) => !esDelHilo(a)) ?? activosDe(r, 'facebook')[0] ?? null;
    if (!fb) {
      await pagina;
      fb = activosDe(r, 'facebook')[0] ?? null;
    }
    d.paginaFacebook = fb?.url ?? null;
    if (!fb) return { lectura: null, motivo: 'No hay una página de Facebook confirmada.' };
    const url = fb.url;
    return seguro(r, 'Anuncios', () => conTope(anunciosActivos(url, r.ctx.negocio.nombre, { tiempoMs: 60_000 }), 65_000, { lectura: null, motivo: 'El lector tardó demasiado.' }), { lectura: null, motivo: 'No se pudo revisar.' });
  };
  const [sitio, anuncios] = await Promise.all([pagina, leerAnuncios()]);
  d.sitio = sitio.lectura;
  d.anuncios = anuncios.lectura ?? segunSuFacebook(r, d.paginaFacebook);
  d.motivo = anuncios.motivo;
  if (d.anuncios?.segun === 'pagina_facebook') {
    r.leida(d.anuncios.pagina, 'Tu página de Facebook');
    r.nota(`La biblioteca de anuncios no se pudo revisar (${d.motivo}); su página de Facebook (${d.anuncios.pagina}), leída el ${fechaCorta(d.anuncios.leidoEn)}, dice que no está publicando anuncios.`);
  } else if (d.anuncios) {
    r.leida(d.anuncios.pagina, 'Biblioteca de anuncios de Meta');
    r.nota(`Biblioteca de anuncios de Meta (${d.anuncios.pagina}): ${d.anuncios.activos} anuncios activos hoy.`);
  } else r.nota(`Anuncios: no se pudo revisar la biblioteca de Meta (${d.motivo}).`);
}

/**
 * Si la biblioteca no se pudo revisar, pero ya leímos su página de Facebook y ahí dice claramente que no está
 * publicando anuncios, eso vale (con su fecha de lectura). Si dice que sí, no se inventa cuántos: se pregunta.
 */
function segunSuFacebook(r: Revision, paginaFacebook: string | null): AnunciosLeidos | null {
  const fb = r.ctx.lecturas.facebook as LecturaPerfilAmplia | undefined;
  if (!fb || fb.anunciaHoy !== false || !paginaFacebook) return null;
  const mismo = (u: string) => (usuarioDeUrl('facebook', u) ?? '').toLowerCase();
  if (!mismo(fb.url) || mismo(fb.url) !== mismo(paginaFacebook)) return null;
  return {
    pagina: fb.url,
    activos: 0,
    // Sin su identificador, la búsqueda por nombre podría mostrar anuncios de otros: se cita su página.
    bibliotecaUrl: fb.idBibliotecaAnuncios ? bibliotecaAnunciosUrl(fb.nombre ?? '', fb.idBibliotecaAnuncios) : fb.url,
    leidoEn: fb.leidoEn,
    segun: 'pagina_facebook',
  };
}

async function dictaminar(r: Revision): Promise<(Dictamen | null)[]> {
  const d = datos.get(r);
  if (!d || !CAMARAS_PUBLICIDAD.some((c) => r.tiene(c))) return [];
  const general = r.tiene('publicidad.anuncios') ? await dictamenAnuncios(r, d) : [];
  return [...general, ...(await dictamenesPorPlataforma(r, d))];
}

/**
 * Las habitaciones de Facebook e Instagram y de Google (punto 24). Lo que se sabe de Meta sale de su biblioteca
 * pública de anuncios; de Google no hay una lista pública que leer: vale lo que dijo el dueño y la etiqueta de
 * Google Ads de su página. Lo que no se sabe queda en gris, con UNA sola pregunta para todo Publicidad.
 */
async function dictamenesPorPlataforma(r: Revision, d: DatosPublicidad): Promise<Dictamen[]> {
  const out: Dictamen[] = [];
  const conviene = dondeAnunciarse(r);
  const primeroGoogle = /^Google/.test(conviene.donde);
  const tieneDestino = !!(d.sitio?.abre || r.ctx.negocio.whatsapp);
  const sinDestino = tieneDestino ? '' : ' Antes de pagar, ten a dónde llegan: tu WhatsApp o tu página.';
  const dicho = d.respuesta === 'si' ? 'Sí' : d.respuesta === 'no' ? 'No' : d.respuesta === 'antes' ? 'Antes sí, ya no' : null;
  const evDueno = dicho ? ev.dueno(`A "¿Hoy pagas anuncios en internet?" contestaste: ${dicho}.`) : null;
  const s = d.sitio?.abre ? d.sitio : null;

  if (r.abierta('publicidad.meta')) {
    const porque = primeroGoogle ? 'A tu negocio le conviene más Google, pero aquí también puedes probar.' : `Es donde más te conviene empezar: ${conviene.porque}.`;
    if (d.anuncios) {
      const n = d.anuncios.activos;
      const evidencia =
        d.anuncios.segun === 'pagina_facebook'
          ? ev.medicion('Tu página de Facebook', `Al leer tu página de Facebook (${d.anuncios.pagina}) el ${fechaCorta(d.anuncios.leidoEn)}, decía que no está publicando anuncios.`, d.anuncios.bibliotecaUrl)
          : ev.medicion('Biblioteca de anuncios de Meta', `Revisamos la biblioteca pública de anuncios de Meta para ${d.anuncios.pagina} el ${r.fecha}: ${n} anuncio${n === 1 ? '' : 's'} activo${n === 1 ? '' : 's'} en Facebook e Instagram.`, d.anuncios.bibliotecaUrl);
      out.push(
        n > 0
          ? {
              camara: 'publicidad.meta',
              semaforo: tieneDestino ? 'verde' : 'amarillo',
              resumen: `Hoy tienes ${n} anuncio${n === 1 ? '' : 's'} activo${n === 1 ? '' : 's'} en Facebook e Instagram.${tieneDestino ? ' ¡Bien!' : ''}`,
              detalle: `${tieneDestino ? 'Te dejamos otros para probar y comparar.' : 'No encontramos a dónde llegan los interesados (tu página o tu WhatsApp).'}`,
              evidencias: [evidencia],
              firmeza: 'firme',
            }
          : {
              camara: 'publicidad.meta',
              semaforo: primeroGoogle ? 'amarillo' : 'rojo',
              resumen: d.respuesta === 'si' ? 'Nos dijiste que sí te anuncias, pero hoy no vemos anuncios tuyos en Facebook ni en Instagram.' : 'Hoy no te anuncias en Facebook ni en Instagram.',
              detalle: `${porque}${sinDestino}`,
              evidencias: [evidencia, ...(evDueno ? [evDueno] : [])],
              firmeza: 'firme',
            },
      );
    } else if (evDueno) {
      out.push({
        camara: 'publicidad.meta',
        semaforo: d.respuesta === 'si' ? 'amarillo' : primeroGoogle ? 'amarillo' : 'rojo',
        resumen: d.respuesta === 'si' ? 'Nos dijiste que sí te anuncias. Aquí tienes anuncios nuevos para Facebook e Instagram.' : d.respuesta === 'antes' ? 'Ya no te anuncias en Facebook ni en Instagram.' : 'Todavía no te anuncias en Facebook ni en Instagram.',
        detalle: `${porque}${sinDestino}`,
        evidencias: [evDueno],
        firmeza: 'firme',
      });
    } else {
      await preguntarAnuncios(r, 'publicidad.meta', d.paginaFacebook ? 'Hoy no pude revisar la biblioteca pública de anuncios.' : 'No tengo tu página de Facebook para revisar tus anuncios.');
    }
  }

  if (r.abierta('publicidad.google')) {
    const porque = primeroGoogle ? `Es donde más te conviene empezar: ${conviene.porque}.` : 'Te sirve para quien ya busca lo que vendes; empieza después de Facebook e Instagram.';
    const etiqueta = !!s?.senales.etiquetaGoogleAds;
    const evEtiqueta = s && etiqueta ? [ev.enlace('Tu página', s.urlFinal ?? s.url, 'Tu página tiene la etiqueta de Google Ads, que sirve para medir lo que traen tus anuncios de Google.')] : [];
    if (evDueno) {
      out.push({
        camara: 'publicidad.google',
        semaforo: d.respuesta === 'si' ? (etiqueta ? 'verde' : 'amarillo') : primeroGoogle ? 'rojo' : 'amarillo',
        resumen:
          d.respuesta === 'si'
            ? etiqueta ? 'Te anuncias y tu página ya mide lo que te traen tus anuncios de Google.' : 'Nos dijiste que sí te anuncias. Aquí tienes anuncios para Google, por si quieres probar.'
            : d.respuesta === 'antes' ? 'Ya no te anuncias en Google.' : 'Todavía no te anuncias en Google.',
        detalle: `${porque}${s ? '' : ' Un anuncio de Google necesita una página a dónde llevar a la gente.'}`,
        evidencias: [evDueno, ...evEtiqueta],
        firmeza: 'firme',
      });
    } else if (etiqueta) {
      out.push({
        camara: 'publicidad.google',
        semaforo: 'amarillo',
        resumen: 'Tu página ya tiene la etiqueta de Google Ads: sirve para medir lo que traen tus anuncios de Google.',
        detalle: porque,
        evidencias: evEtiqueta,
        firmeza: 'firme',
      });
    } else {
      // De Google no hay lista pública de anuncios: se pregunta (si ya se preguntó en otra habitación, no se repite).
      await preguntarAnuncios(r, 'publicidad.google', 'De Google no hay una lista pública de anuncios que pueda revisar.');
    }
  }
  return out;
}

const yaPregunto = new WeakSet<Revision>();

/**
 * La pregunta de siempre, con botones (se puede dejar para después). Una sola vez por revisión: la primera habitación
 * de Publicidad que la necesita la hace; las demás quedan en gris esperando esa misma respuesta.
 */
async function preguntarAnuncios(r: Revision, clave: string, porque: string): Promise<void> {
  if (!r.abierta(clave)) return;
  if (yaPregunto.has(r)) {
    await r.cerrar(clave, { semaforo: 'gris', porque: `${porque} Contéstame la pregunta de anuncios y lo reviso.`, necesita: null });
    return;
  }
  yaPregunto.add(r);
  // Por la cola de peticiones (una a la vez, sin repetir y nada en la apertura: `enviarPedidos`).
  await r.preguntar(clave, {
    semaforo: 'gris',
    porque,
    necesita: { tipo: 'dato', texto: PREGUNTA },
    mensaje: 'Una pregunta rápida: ¿hoy pagas anuncios en internet (Facebook, Instagram, Google o TikTok)? Si no quieres contestar ahorita, no pasa nada.',
    botones: BOTONES,
  });
}

/** "Anuncios y dónde te conviene": si hoy se anuncia y en qué plataforma le conviene. */
async function dictamenAnuncios(r: Revision, d: DatosPublicidad): Promise<Dictamen[]> {
  const conviene = dondeAnunciarse(r);
  const tieneDestino = !!(d.sitio?.abre || r.ctx.negocio.whatsapp);
  const detalleBase = `Dónde te conviene: ${conviene.donde}, porque ${conviene.porque}.${tieneDestino ? '' : ' Antes de pagar anuncios, ten a dónde llegan: tu WhatsApp o tu página.'}`;
  // Las etiquetas para medir anuncios que tiene su página (se ven en su código): dato real, con su página de fuente.
  const s = d.sitio?.abre ? d.sitio : null;
  const etiquetas = s ? [s.senales.pixelMeta ? 'el píxel de Meta (Facebook e Instagram)' : null, s.senales.etiquetaGoogleAds ? 'la etiqueta de Google Ads' : null].filter((x): x is string => !!x) : [];
  const evEtiquetas = s && etiquetas.length ? [ev.enlace('Tu página', s.urlFinal ?? s.url, `Tu página tiene ${lista(etiquetas)}, que sirve para medir lo que traen los anuncios.`)] : [];
  const detalle = `${detalleBase}${!s ? '' : etiquetas.length ? ` Tu página ya tiene ${lista(etiquetas)}: con eso sabes qué clientes te traen tus anuncios.` : ' Tu página no tiene el píxel de Meta ni la etiqueta de Google Ads: si tus anuncios llevan a tu página, con eso sabrías cuántos clientes te traen.'}`;
  const detalleSinAnuncios = `${detalleBase}${etiquetas.length ? ` Tu página ya tiene ${lista(etiquetas)}: cuando te anuncies, vas a poder medir lo que te traen.` : ''}`;
  if (d.anuncios) {
    const n = d.anuncios.activos;
    const evidencia =
      d.anuncios.segun === 'pagina_facebook'
        ? ev.medicion('Tu página de Facebook', `Al leer tu página de Facebook (${d.anuncios.pagina}) el ${fechaCorta(d.anuncios.leidoEn)}, decía que no está publicando anuncios.`, d.anuncios.bibliotecaUrl)
        : ev.medicion('Biblioteca de anuncios de Meta', `Revisamos la biblioteca pública de anuncios de Meta para ${d.anuncios.pagina} el ${r.fecha}: ${n} anuncio${n === 1 ? '' : 's'} activo${n === 1 ? '' : 's'} en Facebook e Instagram.`, d.anuncios.bibliotecaUrl);
    if (n > 0) {
      return [
        {
          camara: 'publicidad.anuncios',
          semaforo: tieneDestino ? 'verde' : 'amarillo',
          resumen: tieneDestino
            ? `Hoy tienes ${n} anuncio${n === 1 ? '' : 's'} activo${n === 1 ? '' : 's'} en Facebook e Instagram. ¡Bien! Te dejamos ideas para que rindan más.`
            : `Tienes ${n} anuncio${n === 1 ? '' : 's'} activo${n === 1 ? '' : 's'}, pero no encontramos una página ni un WhatsApp a donde lleguen los interesados.`,
          detalle,
          evidencias: [evidencia, ...evEtiquetas],
          firmeza: 'firme',
        },
      ];
    }
    if (d.respuesta === 'si') {
      return [
        {
          camara: 'publicidad.anuncios',
          semaforo: 'amarillo',
          resumen: 'Nos dijiste que sí te anuncias, pero hoy no vemos anuncios activos de tu página en Facebook ni en Instagram (quizá son de Google o TikTok).',
          detalle,
          evidencias: [evidencia, ev.dueno('A "¿Hoy pagas anuncios en internet?" contestaste: Sí.'), ...evEtiquetas],
          firmeza: 'firme',
        },
      ];
    }
    return [
      {
        camara: 'publicidad.anuncios',
        semaforo: 'rojo',
        resumen: `Hoy no tienes anuncios activos en Facebook ni en Instagram. Con poco presupuesto, bien dirigido, te pueden encontrar clientes nuevos.`,
        detalle: detalleSinAnuncios,
        evidencias: [evidencia, ...evEtiquetas],
        firmeza: 'firme',
      },
    ];
  }
  if (d.respuesta) {
    const dicho = d.respuesta === 'si' ? 'Sí' : d.respuesta === 'no' ? 'No' : 'Antes sí, ya no';
    const evidencia = ev.dueno(`A "¿Hoy pagas anuncios en internet?" contestaste: ${dicho}.`);
    if (d.respuesta === 'si') {
      return [
        {
          camara: 'publicidad.anuncios',
          semaforo: tieneDestino ? 'verde' : 'amarillo',
          resumen: tieneDestino ? 'Nos dijiste que sí te anuncias. Te dejamos ideas para que tus anuncios rindan más.' : 'Te anuncias, pero no encontramos a dónde llegan los interesados (una página o tu WhatsApp).',
          detalle,
          evidencias: [evidencia, ...evEtiquetas],
          firmeza: 'firme',
        },
      ];
    }
    return [
      {
        camara: 'publicidad.anuncios',
        semaforo: 'rojo',
        resumen: d.respuesta === 'antes' ? 'Ya no te anuncias. Te dejamos anuncios listos para volver con poco presupuesto y bien dirigido.' : 'Todavía no te anuncias. Te dejamos anuncios listos para empezar con poco presupuesto y bien dirigido.',
        detalle: detalleSinAnuncios,
        evidencias: [evidencia, ...evEtiquetas],
        firmeza: 'firme',
      },
    ];
  }
  // No se pudo revisar ni lo sabemos: se pregunta con botones (se puede dejar para después).
  if (r.abierta('publicidad.anuncios')) {
    const porque = etiquetas.length
      ? `Tu página tiene ${lista(etiquetas)}, pero no pude ver si hoy tienes anuncios activos.`
      : d.paginaFacebook
        ? 'Hoy no pude revisar la biblioteca pública de anuncios.'
        : 'No tengo tu página de Facebook para revisar tus anuncios.';
    await preguntarAnuncios(r, 'publicidad.anuncios', porque);
  }
  return [];
}

const DEFINICION: DefinicionRevisora = {
  hormiga: 'publicidad',
  frases: FRASES,
  leer,
  dictaminar,
  // Todo lo medible ya quedó cerrado con código: no hace falta gastar en el agente.
  agente: async () => null,
};

export const revisarPublicidad: Revisora = async (ctx) => {
  await correrRevisora(ctx, DEFINICION);
};

/** Solo para pruebas. */
export const _publicidad = { respuestaAnuncios, bibliotecaAnunciosUrl };
