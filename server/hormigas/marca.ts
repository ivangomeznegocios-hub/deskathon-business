/**
 * HORMIGUITA DE MARCA · revisa nombre contra marcas conocidas, colores y letras, logo, textos,
 * uso parejo en todos lados, registro de marca (lo dijo el dueño) y plantillas. Carril C.
 */
import type { BotonRapido } from '../../shared/contrato';
import type { Revisora } from '../tipos';
import type { LecturaFichaAmplia, LecturaPerfilAmplia } from '../herramientas/apify';
import type { LecturaPaginaAmplia } from '../herramientas/pagina';
import { nombreContenido, parecido } from '../herramientas/texto';
import { capturasParaModelo, leerCapturas, perfilDeCaptura, type CapturaLeida } from './capturas';
import { correrRevisora, ev, parteImagen, seguro, type DefinicionRevisora, type Dictamen, type Revision } from './comun';
import { activosDe, asegurarRed, asegurarSitio, completarPerfil, fichaParaModelo, perfilParaModelo, sitioParaModelo } from './lecturas';

interface Lugar {
  donde: string;
  url: string;
  nombre: string | null;
  descripcion: string | null;
}

interface DatosMarca {
  sitio: LecturaPaginaAmplia | null;
  redes: LecturaPerfilAmplia[];
  ficha: LecturaFichaAmplia | null;
  capturas: CapturaLeida[];
  /** Redes confirmadas que no se pudieron leer. */
  sinLeer: { red: string; url: string }[];
  /** Ids de imágenes para el modelo (logo, fotos de perfil, publicaciones). */
  imagenes: { id: string; etiqueta: string }[];
}

const datos = new WeakMap<Revision, DatosMarca>();

const FRASES: Record<string, string> = {
  'marca.nombre': 'Comparando tu nombre…',
  'marca.colores': 'Viendo tus colores…',
  'marca.logo': 'Mirando tu logo…',
  'marca.textos': 'Leyendo cómo te describes…',
  'marca.manual': 'Comparando tus perfiles…',
  'marca.registro': 'Anotando tu respuesta…',
  'marca.plantillas': 'Viendo tus publicaciones…',
};

const NOMBRE_RED: Record<string, string> = { instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok' };

async function leer(r: Revision): Promise<void> {
  const d: DatosMarca = { sitio: null, redes: [], ficha: null, capturas: [], sinLeer: [], imagenes: [] };
  datos.set(r, d);
  // Los perfiles sin confirmar esperan a la página: si ella los enlaza, se leen como suyos.
  const pagina = seguro(r, 'Página', () => asegurarSitio(r, { velocidad: false }), { activo: null, lectura: null });
  const [capturas, sitio, ig, fb, tt] = await Promise.all([
    seguro(r, 'Capturas', () => leerCapturas(r), [] as CapturaLeida[]),
    pagina,
    seguro(r, 'Instagram', () => asegurarRed(r, 'instagram', { sitio: pagina }), null),
    seguro(r, 'Facebook', () => asegurarRed(r, 'facebook', { sitio: pagina }), null),
    seguro(r, 'TikTok', () => asegurarRed(r, 'tiktok', { sitio: pagina }), null),
  ]);
  d.capturas = capturas;
  d.sitio = sitio.lectura;
  for (const x of [ig, fb, tt]) {
    if (!x?.activo) continue;
    if (x.lectura) d.redes.push(x.lectura);
    else {
      const cap = capturas.map((c) => perfilDeCaptura(c, x.activo!.url)).find((p) => p?.red === x.red);
      if (cap) {
        d.redes.push(cap);
        await r.ctx.guardarLectura(x.red, cap).catch(() => undefined);
      } else d.sinLeer.push({ red: x.red, url: x.activo.url });
    }
  }
  const previa = r.ctx.lecturas.google as LecturaFichaAmplia | undefined;
  if (previa) {
    d.ficha = previa;
    if (previa.comoSeLeyo !== 'captura') r.leida(previa.url, previa.nombre);
  }
  if (d.sitio?.logoId) d.imagenes.push({ id: d.sitio.logoId, etiqueta: 'Logo de su página' });
  for (const x of d.redes) {
    if (x.fotoPerfilId) d.imagenes.push({ id: x.fotoPerfilId, etiqueta: `Foto de perfil de ${NOMBRE_RED[x.red]}` });
  }
  const ig1 = d.redes.find((x) => x.red === 'instagram') ?? d.redes[0];
  for (const p of (ig1?.publicaciones ?? []).filter((p) => p.imagenId).slice(0, 4)) {
    d.imagenes.push({ id: p.imagenId as string, etiqueta: `Publicación de ${NOMBRE_RED[ig1.red]} del ${p.fecha?.slice(0, 10) ?? 'sin fecha'}` });
  }
  if (d.sitio?.capturaId) d.imagenes.push({ id: d.sitio.capturaId, etiqueta: 'Su página vista en celular' });
  await completarPerfil(r, { sitio: d.sitio, ficha: d.ficha, redes: d.redes });
}

/* ───────────── Dictámenes ───────────── */

function lugares(d: DatosMarca): Lugar[] {
  const res: Lugar[] = [];
  if (d.sitio?.abre) res.push({ donde: 'Tu página', url: d.sitio.urlFinal ?? d.sitio.url, nombre: d.sitio.nombreSitio ?? d.sitio.titulo, descripcion: d.sitio.descripcion ?? d.sitio.h1[0] ?? null });
  for (const x of d.redes) if (x.comoSeLeyo !== 'captura') res.push({ donde: NOMBRE_RED[x.red], url: x.url, nombre: x.nombre, descripcion: x.descripcion });
  if (d.ficha && d.ficha.comoSeLeyo !== 'captura') res.push({ donde: 'Google Maps', url: d.ficha.url, nombre: d.ficha.nombre, descripcion: d.ficha.descripcion });
  return res;
}

const BOTONES_REGISTRO: BotonRapido[] = [
  { valor: 'marca_registrada_si', texto: 'Sí, ya está registrada' },
  { valor: 'marca_registrada_no', texto: 'No' },
  { valor: 'marca_registrada_no_se', texto: 'No sé' },
];

/** Respuesta del dueño sobre el registro: el campo del perfil o lo que se anotó en notas desde el chat. */
function respuestaRegistro(r: Revision): 'si' | 'no' | 'no_se' | null {
  const p = r.ctx.negocio.perfil;
  if (p.marcaRegistrada) return p.marcaRegistrada;
  const nota = Object.entries(p.notas ?? {}).find(([k]) => /marca.?registrada|registro.?de.?marca/i.test(k))?.[1];
  if (!nota) return null;
  const v = nota.toLowerCase();
  if (/no.?s[eé]|no_se/.test(v)) return 'no_se';
  if (/^s[ií]\b/.test(v) || /registrada_si|ya est[aá]/.test(v)) return 'si';
  if (/^no\b|_no$|no est[aá]/.test(v)) return 'no';
  return null;
}

async function dictamenRegistro(r: Revision): Promise<Dictamen | null> {
  const resp = respuestaRegistro(r);
  if (resp === 'si') return { camara: 'marca.registro', semaforo: 'verde', resumen: 'Nos dijiste que tu marca ya está registrada. ¡Bien!', evidencias: [ev.dueno('A "¿Tu marca está registrada?" contestaste: Sí.')], firmeza: 'firme' };
  if (resp === 'no') return { camara: 'marca.registro', semaforo: 'amarillo', resumen: 'Nos dijiste que tu marca todavía no está registrada. Te dejamos los pasos por si quieres hacerlo; no es urgente.', evidencias: [ev.dueno('A "¿Tu marca está registrada?" contestaste: No.')], firmeza: 'firme' };
  if (resp === 'no_se') return { camara: 'marca.registro', semaforo: 'amarillo', resumen: 'No sabes si tu marca está registrada. Te dejamos cómo revisarlo y los pasos, por si hace falta.', evidencias: [ev.dueno('A "¿Tu marca está registrada?" contestaste: No sé.')], firmeza: 'firme' };
  // Sin respuesta: se pregunta con botones (se puede dejar para después).
  if (r.abierta('marca.registro')) {
    await r.cerrar('marca.registro', { semaforo: 'gris', porque: 'Todavía no sabemos si tu marca está registrada.', necesita: { tipo: 'dato', texto: '¿Tu marca está registrada ante el IMPI?' } });
    await r.ctx
      .decir('Una pregunta rápida: ¿tu marca ya está registrada ante el IMPI? Si no sabes, no pasa nada.', { botones: BOTONES_REGISTRO, pide: { tipo: 'dato', texto: '¿Tu marca está registrada ante el IMPI?' }, camara: 'marca.registro' })
      .catch(() => undefined);
  }
  return null;
}

function dictamenTextos(r: Revision, d: DatosMarca): Dictamen | null {
  const conTexto = lugares(d).filter((l) => l.descripcion && l.descripcion.length >= 12);
  if (conTexto.length === 0) {
    if (d.sinLeer.length && !d.sitio?.abre) return null;
    const revisados = lugares(d).map((l) => (l.donde === 'Tu página' ? 'tu página' : `tu ${l.donde}`));
    const sinLeer = d.sinLeer.map((x) => NOMBRE_RED[x.red]);
    // Solo se afirma de lo que sí se leyó; si faltó leer un perfil, es amarillo (no rojo).
    if (sinLeer.length) {
      return {
        camara: 'marca.textos',
        semaforo: 'amarillo',
        resumen: `En ${revisados.join(' y ') || 'lo que revisamos'} no hay una frase que diga a qué te dedicas.`,
        detalle: `Tu ${sinLeer.join(' ni tu ')} no lo pude leer.`,
        evidencias: d.sitio?.abre
          ? [ev.enlace('Tu página', d.sitio.urlFinal ?? d.sitio.url, `${d.sitio.titulo ? `Título: "${d.sitio.titulo}"` : 'Sin título'}; sin descripción del negocio.`)]
          : [ev.medicion('Revisión de tus perfiles', `Revisamos ${revisados.join(', ')} el ${r.fecha}: sin descripción del negocio.`)],
        firmeza: 'sugerido',
      };
    }
    // No se leyó nada suyo, pero sí tiene página o perfiles: no se afirma nada (queda en gris).
    if (revisados.length === 0 && activosDe(r, ['sitio', 'instagram', 'facebook', 'tiktok', 'google_maps']).length > 0) return null;
    // Solo se nombra lo que sí se revisó.
    const donde =
      revisados.length > 1
        ? `Ni en ${revisados.slice(0, -1).join(', ni en ')} ni en ${revisados[revisados.length - 1]} hay`
        : revisados.length === 1
          ? `En ${revisados[0]} no hay`
          : 'Todavía no hay en internet';
    return {
      camara: 'marca.textos',
      semaforo: 'rojo',
      resumen: `${donde} una frase clara que diga a qué te dedicas.`,
      evidencias: d.sitio?.abre
        ? [ev.enlace('Tu página', d.sitio.urlFinal ?? d.sitio.url, `${d.sitio.titulo ? `Título: "${d.sitio.titulo}"` : 'Sin título'}; sin descripción del negocio.`)]
        : [ev.medicion('Revisión de tus perfiles', `Revisamos ${revisados.length ? revisados.join(', ') : 'tus enlaces confirmados'} el ${r.fecha}: sin descripción del negocio.`)],
      firmeza: 'sugerido',
    };
  }
  if (conTexto.length === 1) {
    const l = conTexto[0];
    return {
      camara: 'marca.textos',
      semaforo: 'amarillo',
      resumen: `Solo encontramos cómo te describes en ${l.donde === 'Tu página' ? 'tu página' : `tu ${l.donde}`}; en lo demás falta o no se pudo leer.`,
      evidencias: [ev.enlace(l.donde, l.url, `Dice: "${(l.descripcion as string).slice(0, 180)}".`)],
      firmeza: 'sugerido',
    };
  }
  let minimo = 1;
  let par: [Lugar, Lugar] = [conTexto[0], conTexto[1]];
  for (let i = 0; i < conTexto.length; i++) {
    for (let j = i + 1; j < conTexto.length; j++) {
      const p = parecido(conTexto[i].descripcion, conTexto[j].descripcion);
      if (p < minimo) {
        minimo = p;
        par = [conTexto[i], conTexto[j]];
      }
    }
  }
  const evid = par.map((l) => ev.enlace(l.donde, l.url, `Dice: "${(l.descripcion as string).slice(0, 160)}".`));
  if (minimo >= 0.3) return { camara: 'marca.textos', semaforo: 'verde', resumen: `Cuentas lo mismo en ${conTexto.map((l) => (l.donde === 'Tu página' ? 'tu página' : l.donde)).join(', ')}: se entiende a qué te dedicas.`, evidencias: evid, firmeza: 'sugerido' };
  return {
    camara: 'marca.textos',
    semaforo: 'amarillo',
    resumen: `No cuentas lo mismo en todos lados: en ${par[0].donde === 'Tu página' ? 'tu página' : par[0].donde} y en ${par[1].donde === 'Tu página' ? 'tu página' : par[1].donde} te describes distinto.`,
    evidencias: evid,
    firmeza: 'sugerido',
  };
}

function dictamenManual(r: Revision, d: DatosMarca): Dictamen | null {
  const conNombre = lugares(d).filter((l) => l.nombre);
  const base = r.ctx.negocio.nombre;
  if (conNombre.length < 2 || !base) return null;
  const distintos = conNombre.filter((l) => !nombreContenido(base, l.nombre) && parecido(base, l.nombre) < 0.5);
  if (distintos.length === 0) return null;
  return {
    camara: 'marca.manual',
    semaforo: 'amarillo',
    resumen: `Tu nombre no aparece igual en todos lados: en ${distintos.map((l) => (l.donde === 'Tu página' ? 'tu página' : l.donde)).join(' y ')} se lee distinto.`,
    evidencias: distintos.slice(0, 2).map((l) => ev.enlace(l.donde, l.url, `Nombre: "${l.nombre}".`)),
    firmeza: 'sugerido',
  };
}

function sinImagenes(r: Revision, d: DatosMarca, camara: string, peticion: string): Dictamen | null {
  if (d.imagenes.length || d.capturas.length) return null;
  return {
    camara,
    semaforo: 'gris',
    resumen: 'No tuve imágenes tuyas para revisarlo.',
    evidencias: [],
    firmeza: 'sugerido',
    necesita: { tipo: camara === 'marca.logo' ? 'foto' : 'captura', texto: peticion },
    porque: d.sinLeer.length ? `No pude leer tu ${d.sinLeer.map((x) => NOMBRE_RED[x.red]).join(' ni tu ')} para ver tus imágenes.` : 'No encontré imágenes tuyas en lo que revisamos.',
  };
}

async function dictaminar(r: Revision): Promise<(Dictamen | null)[]> {
  const d = datos.get(r);
  if (!d) return [];
  const registro = r.tiene('marca.registro') ? await dictamenRegistro(r) : null;
  const sitioColores = d.sitio?.abre && d.sitio.colores.length ? d.sitio : null;
  return [
    registro,
    r.tiene('marca.textos') ? dictamenTextos(r, d) : null,
    r.tiene('marca.manual') ? dictamenManual(r, d) : null,
    r.tiene('marca.logo') ? sinImagenes(r, d, 'marca.logo', 'Mándame tu logo: una foto o el archivo que tengas') : null,
    r.tiene('marca.colores')
      ? sitioColores
        ? {
            camara: 'marca.colores',
            semaforo: 'amarillo',
            resumen: `En tu página usas estos colores: ${sitioColores.colores.slice(0, 3).join(', ')}. Falta ver si se repiten igual en tus redes y en tu logo.`,
            evidencias: [ev.enlace('Tu página', sitioColores.urlFinal ?? sitioColores.url, `Colores que declara la página: ${sitioColores.colores.join(', ')}${sitioColores.tipografias.length ? `; letras: ${sitioColores.tipografias.slice(0, 2).join(', ')}` : ''}.`)],
            firmeza: 'sugerido',
          }
        : sinImagenes(r, d, 'marca.colores', 'Mándame una captura de tu perfil o de tu página donde se vean tus colores')
      : null,
    r.tiene('marca.plantillas') ? sinImagenes(r, d, 'marca.plantillas', 'Mándame una captura de tus últimas publicaciones') : null,
  ];
}

const CRITERIOS = `- marca.nombre: busca en internet si hay marcas conocidas o registradas con el mismo nombre o uno muy parecido, sobre todo en su mismo giro y en México (prueba "<nombre> marca", "<nombre> <giro>", y si hay dudas "<nombre> IMPI"). Es orientación, no dictamen legal: dilo así. Verde si no aparece nada parecido en su giro (evidencia medicion con lo que buscaste, resultado y fecha). Amarillo si hay un nombre parecido en otro giro o en otra ciudad. Rojo si hay una marca conocida con el mismo nombre en su giro (evidencia enlace a lo que encontraste) y crea una alerta marca_parecida. No confundas los perfiles del propio negocio con otra marca.
- marca.colores: mira las imágenes (logo, fotos de perfil, publicaciones, página) y los colores de su página. Verde si usa siempre los mismos 2–4 colores y letras, y se leen bien. Amarillo si cambian entre lugares o hay poco contraste. Rojo si no hay ningún color ni letra reconocible. Nombra los colores en palabras sencillas ("rosa", "vino", "dorado").
- marca.logo: ¿tiene logo? ¿se ve nítido en chico (como foto de perfil)? ¿funcionaría en fondo claro y oscuro? Verde si sí; amarillo si existe pero es una foto con letras, se lee mal en chico o está borroso; rojo si no tiene logo (la foto de perfil es una foto cualquiera y no hay logo en su página).
- marca.textos: ¿explica igual y claro a qué se dedica en cada lugar (página, Instagram, Facebook, TikTok, Google)? Cita lo que dice cada uno.
- marca.manual: ¿el logo, los colores y el nombre se ven iguales en redes, página y Google? Compara las imágenes entre sí y los nombres.
- marca.plantillas (si aplica): ¿sus publicaciones se reconocen como de la misma marca (mismos colores, letras o marco)? Mira las publicaciones.
- marca.registro: ya lo contestó o se le preguntó al dueño; no lo cambies.`;

async function agente(r: Revision) {
  const d = datos.get(r);
  if (!d) return null;
  const imagenes = (await Promise.all(d.imagenes.slice(0, 9).map((i) => parteImagen(r, i.id, i.etiqueta)))).flat();
  const material = [
    { tipo: 'texto' as const, texto: `Página:\n${JSON.stringify(sitioParaModelo(d.sitio))}` },
    { tipo: 'texto' as const, texto: `Redes leídas:\n${JSON.stringify(d.redes.map(perfilParaModelo))}\nRedes confirmadas que no se pudieron leer: ${JSON.stringify(d.sinLeer)}` },
    { tipo: 'texto' as const, texto: `Ficha de Google (si ya se leyó):\n${JSON.stringify(fichaParaModelo(d.ficha))}` },
    ...imagenes,
    ...(await capturasParaModelo(r, d.capturas)),
  ];
  return { criterios: CRITERIOS, material, web: { buscar: 5, leer: 4 }, maxPasos: 22 };
}

const DEFINICION: DefinicionRevisora = { hormiga: 'marca', frases: FRASES, leer, dictaminar, agente };

export const revisarMarca: Revisora = async (ctx) => {
  await correrRevisora(ctx, DEFINICION);
};

/** Solo para pruebas. */
export const _marca = { lugares, activosDe };
