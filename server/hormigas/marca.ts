/**
 * HORMIGUITA DE MARCA · revisa nombre contra marcas conocidas, colores y letras, logo, textos,
 * uso parejo en todos lados, registro de marca (lo dijo el dueño) y plantillas. Carril C.
 */
import type { BotonRapido } from '../../shared/contrato';
import type { Revisora } from '../tipos';
import type { LecturaFichaAmplia, LecturaPerfilAmplia } from '../herramientas/apify';
import type { LecturaPaginaAmplia } from '../herramientas/pagina';
import { coloresDeImagen, distancia, esColorDeMarca, hexARgb, medidasDeImagen, nombreColor, nombresDeColores } from '../herramientas/colores';
import { nombreContenido, parecido } from '../herramientas/texto';
import { capturasParaModelo, leerCapturas, perfilDeCaptura, type CapturaLeida } from './capturas';
import { correrRevisora, ev, nombreReal, parteImagen, seguro, type DefinicionRevisora, type Dictamen, type Revision } from './comun';
import { activosDe, asegurarRed, asegurarSitio, completarPerfil, fichaGuardadaSuya, fichaParaModelo, perfilParaModelo, sitioParaModelo } from './lecturas';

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
  /** El logo de su página, medido: tamaño en pixeles y sus colores (null si no hay o no se pudo leer). */
  logo: { url: string; ancho: number | null; alto: number | null; formato: string | null; colores: string[] } | null;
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
  const d: DatosMarca = { sitio: null, redes: [], ficha: null, capturas: [], sinLeer: [], imagenes: [], logo: null };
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
        await r.guardarLectura(x.red, cap);
      } else d.sinLeer.push({ red: x.red, url: x.activo.url });
    }
  }
  // La ficha de Google solo cuenta si está confirmada como suya (nunca una que solo se parece por nombre).
  const previa = fichaGuardadaSuya(r);
  if (previa) {
    d.ficha = previa;
    if (previa.comoSeLeyo !== 'captura') r.leida(previa.url, previa.nombre);
  }
  if (d.sitio?.logoId) {
    d.imagenes.push({ id: d.sitio.logoId, etiqueta: 'Logo de su página' });
    // Se mide el logo: tamaño y colores (sin adivinar: si el formato no se puede leer, queda sin dato).
    const archivo = await r.ctx.archivos.leer(d.sitio.logoId).catch(() => null);
    if (archivo && d.sitio.logoUrl) {
      const m = medidasDeImagen(archivo.bytes);
      const svg = /svg/i.test(archivo.mime) || /\.svg(\?|$)/i.test(d.sitio.logoUrl);
      const colores = (coloresDeImagen(archivo.bytes, archivo.mime) ?? []).filter((c) => esColorDeMarca(c.hex) && c.proporcion >= 0.08).map((c) => c.hex);
      d.logo = { url: d.sitio.logoUrl, ancho: m?.ancho ?? null, alto: m?.alto ?? null, formato: svg ? 'svg' : (m?.formato ?? null), colores };
      r.nota(`Logo de tu página (${d.logo.url}): ${svg ? 'SVG' : m ? `${m.ancho} × ${m.alto} px` : 'sin medidas'}; colores: ${colores.length ? nombresDeColores(colores).join(', ') : 'sin color de marca'}.`);
    }
  }
  for (const x of d.redes) {
    if (x.fotoPerfilId && !d.imagenes.some((i) => i.id === x.fotoPerfilId)) d.imagenes.push({ id: x.fotoPerfilId, etiqueta: `Foto de perfil de ${NOMBRE_RED[x.red]}` });
  }
  // El logo guardado en su perfil (casi siempre lo subió el dueño) también se mira: no se le vuelve a pedir.
  const logoDueno = r.ctx.negocio.perfil.logoActualId;
  if (logoDueno && !d.imagenes.some((i) => i.id === logoDueno)) d.imagenes.push({ id: logoDueno, etiqueta: 'Su logo actual (guardado en su perfil; casi siempre lo subió el dueño)' });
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
  // Sin nombre todavía no hay marca que registrar: no se pregunta por el IMPI.
  if (!resp && !nombreReal(r)) {
    return { camara: 'marca.registro', semaforo: 'gris', resumen: 'Todavía no hay un nombre que registrar.', porque: 'Cuando elijas el nombre de tu negocio, vemos si está libre para registrarlo.', evidencias: [], firmeza: 'firme' };
  }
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
    const aqui = l.donde === 'Tu página' ? 'tu página' : `tu ${l.donde}`;
    const sinTexto = lugares(d).filter((x) => x !== l && !(x.descripcion && x.descripcion.length >= 12)).map((x) => (x.donde === 'Tu página' ? 'tu página' : `tu ${x.donde}`));
    const sinLeer = d.sinLeer.map((x) => `tu ${NOMBRE_RED[x.red]}`);
    // Es el único lugar suyo que hay (y se leyó): ahí sí lo dice.
    if (sinTexto.length === 0 && sinLeer.length === 0) {
      return {
        camara: 'marca.textos',
        semaforo: 'verde',
        resumen: `En ${aqui} dices a qué te dedicas: "${recorte(l.descripcion, 110).replace(/[.\s]+$/, '')}".`,
        evidencias: [ev.enlace(l.donde, l.url, `Dice: "${(l.descripcion as string).slice(0, 180)}".`)],
        firmeza: 'sugerido',
      };
    }
    return {
      camara: 'marca.textos',
      semaforo: 'amarillo',
      resumen: `En ${aqui} sí dices a qué te dedicas${sinTexto.length ? `; en ${lista(sinTexto)} no` : ''}.`,
      detalle: sinLeer.length ? `${lista(sinLeer).replace(/^tu/, 'Tu')} no lo pude leer.` : undefined,
      evidencias: [ev.enlace(l.donde, l.url, `Dice: "${(l.descripcion as string).slice(0, 180)}".`), ...sinTexto.slice(0, 1).flatMap((x) => {
        const otro = lugares(d).find((y) => (y.donde === 'Tu página' ? 'tu página' : `tu ${y.donde}`) === x);
        return otro ? [ev.enlace(otro.donde, otro.url, 'Sin una frase que diga a qué te dedicas.')] : [];
      })],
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
  const base = nombreReal(r);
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

function hayImagenes(d: DatosMarca): boolean {
  // Una captura que no se pudo leer no cuenta como imagen revisada (el agente con IA real igual la ve).
  return d.imagenes.length > 0 || d.capturas.some((c) => c.datos);
}

function sinImagenes(d: DatosMarca, camara: string, peticion: string, o: { tipo?: 'foto' | 'captura'; porque?: string } = {}): Dictamen | null {
  if (hayImagenes(d)) return null;
  return {
    camara,
    semaforo: 'gris',
    resumen: 'No tuve imágenes tuyas para revisarlo.',
    evidencias: [],
    firmeza: 'sugerido',
    necesita: { tipo: o.tipo ?? (camara === 'marca.logo' ? 'foto' : 'captura'), texto: peticion },
    porque: o.porque ?? (d.sinLeer.length ? `No pude leer tu ${d.sinLeer.map((x) => NOMBRE_RED[x.red]).join(' ni tu ')} para ver tus imágenes.` : 'No encontré imágenes tuyas en lo que revisamos.'),
  };
}

const PIDE_LOGO = 'Mándame tu logo: una foto o el archivo que tengas';

/** Lo que el dueño ya contestó que no tiene (y nada suyo dice lo contrario): no se le vuelve a pedir (H-43). */
interface LoQueNoTiene {
  logo: boolean;
  /** No usa redes donde se publica (nada o solo WhatsApp) y no hay perfiles suyos confirmados. */
  redes: boolean;
  /** No hay página suya que revisar (lo dijo, o no hay ninguna confirmada). */
  pagina: boolean;
  /** Lo que contestó, para citarlo como evidencia. */
  dijo: string[];
}

const REDES_CON_PUBLICACIONES = /instagram|facebook|tiktok|youtube|pinterest|twitter|threads|linkedin|^x$/i;

function loQueNoTiene(r: Revision, d: DatosMarca): LoQueNoTiene {
  const p = r.ctx.negocio.perfil;
  const notas = p.notas ?? {};
  const dijoNo = (v: string | undefined) => !!v && /^(no|nada|ninguno|ninguna)\b/i.test(v.trim());
  const logo = dijoNo(notas.logo) && !p.logoActualId && !d.sitio?.logoId && !d.logo;
  const usa = Array.isArray(p.redesQueUsa) ? p.redesQueUsa.map((x) => String(x).trim()) : null;
  const perfiles = d.redes.length + d.sinLeer.length > 0 || activosDe(r, ['instagram', 'facebook', 'tiktok']).length > 0;
  const redes = !!usa && !usa.some((x) => REDES_CON_PUBLICACIONES.test(x)) && !perfiles;
  const sinSitio = !d.sitio?.abre && activosDe(r, 'sitio').length === 0;
  const dijo: string[] = [];
  if (logo) dijo.push('Nos dijiste que todavía no tienes logo.');
  if (redes && usa) {
    const whats = usa.some((x) => /whats/i.test(x));
    dijo.push(usa.length === 0 ? 'Nos dijiste que todavía no usas redes sociales.' : whats && usa.every((x) => /whats/i.test(x)) ? 'Nos dijiste que solo usas WhatsApp.' : 'Nos dijiste que no usas Instagram, Facebook ni TikTok.');
  }
  if (sinSitio && dijoNo(notas.pagina)) dijo.push('Nos dijiste que todavía no tienes página.');
  return { logo, redes, pagina: sinSitio, dijo };
}

function dueno(sin: LoQueNoTiene, ...cuales: ('logo' | 'redes' | 'pagina')[]) {
  const textos = sin.dijo.filter((t) => cuales.some((c) => (c === 'logo' ? /logo/ : c === 'redes' ? /redes|WhatsApp|Instagram/ : /página/).test(t)));
  return [ev.dueno((textos.length ? textos : sin.dijo).join(' '))];
}

/** Sin logo, ni página ni redes: no hay colores ni letras que revisar (no se le piden capturas que no existen). */
function marcaQueNoExiste(d: DatosMarca, sin: LoQueNoTiene): { colores: Dictamen | null; manual: Dictamen | null } {
  if (!sin.logo || !sin.redes || !sin.pagina || hayImagenes(d)) return { colores: null, manual: null };
  return {
    colores: {
      camara: 'marca.colores',
      semaforo: 'rojo',
      resumen: 'Todavía no tienes colores ni letras propios: sin ellos, lo que publiques no se reconoce como tuyo.',
      evidencias: dueno(sin, 'logo', 'redes', 'pagina'),
      firmeza: 'firme',
    },
    manual: {
      camara: 'marca.manual',
      semaforo: 'rojo',
      resumen: 'Todavía no hay una forma fija de usar tu marca: sin logo ni colores propios, cada cosa que hagas se verá distinta.',
      evidencias: dueno(sin, 'logo', 'redes', 'pagina'),
      firmeza: 'firme',
    },
  };
}

function recorte(t: string | null | undefined, n: number): string {
  const s = (t ?? '').replace(/\s+/g, ' ').trim();
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

function lista(xs: string[]): string {
  return xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`;
}

/** Colores: los de su página, comparados con los de su logo (medidos). Se nombran en palabras sencillas. */
function dictamenColores(d: DatosMarca, s: LecturaPaginaAmplia): Dictamen {
  const url = s.urlFinal ?? s.url;
  const deSitio = s.colores.slice(0, 4);
  const letras = s.tipografias.length ? `; letras: ${s.tipografias.slice(0, 2).join(', ')}` : '';
  const evidencias = [ev.enlace('Tu página', url, `Colores de la página: ${deSitio.map((h) => `${nombreColor(h)} (${h})`).join(', ')}${letras}.`)];
  const otrasRedes = d.redes.length + d.sinLeer.length > 0;
  const delLogo = d.logo?.colores ?? [];
  if (d.logo && delLogo.length) {
    evidencias.push(ev.enlace('Tu página', url, `Logo de la página (${d.logo.url}): ${delLogo.map((h) => `${nombreColor(h)} (${h})`).join(', ')}.`));
    const cerca = (h: string) => s.colores.some((x) => distancia(hexARgb(h)!, hexARgb(x)!) < 60);
    const nombresLogo = nombresDeColores(delLogo);
    if (delLogo.every(cerca)) {
      const otros = nombresDeColores(deSitio).filter((x) => !nombresLogo.includes(x)).slice(0, 2);
      return {
        camara: 'marca.colores',
        semaforo: otrasRedes ? 'amarillo' : 'verde',
        resumen: `Tu página repite el ${lista(nombresLogo)} de tu logo${otros.length ? `, junto con ${lista(otros)}` : ''}.${otrasRedes ? ' Falta ver si en tus redes también.' : ''}`,
        evidencias,
        firmeza: 'sugerido',
      };
    }
    return {
      camara: 'marca.colores',
      semaforo: 'amarillo',
      resumen: `Tu logo es ${lista(nombresLogo)}, pero tu página usa sobre todo ${lista(nombresDeColores(deSitio).slice(0, 3))}: conviene que sean los mismos.`,
      evidencias,
      firmeza: 'sugerido',
    };
  }
  return {
    camara: 'marca.colores',
    semaforo: 'amarillo',
    resumen: `En tu página usas ${lista(nombresDeColores(deSitio).slice(0, 3))}. Falta ver si se repiten igual en ${otrasRedes ? 'tus redes y en ' : ''}tu logo.`,
    evidencias,
    firmeza: 'sugerido',
  };
}

/** Logo: lo medible con código es su tamaño (uno chico se ve borroso al agrandarlo). Lo demás lo ve el agente. */
function dictamenLogo(d: DatosMarca): Dictamen | null {
  const l = d.logo;
  const s = d.sitio;
  if (!l || !s?.abre || l.formato === 'svg' || l.ancho == null || l.alto == null) return null;
  if (Math.max(l.ancho, l.alto) >= 300) return null;
  return {
    camara: 'marca.logo',
    semaforo: 'amarillo',
    resumen: `El logo de tu página es una imagen chica (${l.ancho} × ${l.alto} pixeles): al agrandarlo para tu foto de perfil o para imprimir se ve borroso.`,
    detalle: 'Si tienes el archivo original más grande, mándamelo.',
    evidencias: [ev.enlace('Tu página', s.urlFinal ?? s.url, `Logo de la página: ${l.url} (${l.ancho} × ${l.alto} pixeles).`)],
    firmeza: 'sugerido',
  };
}

async function dictaminar(r: Revision): Promise<(Dictamen | null)[]> {
  const d = datos.get(r);
  if (!d) return [];
  const registro = r.tiene('marca.registro') ? await dictamenRegistro(r) : null;
  const sitioColores = d.sitio?.abre && d.sitio.colores.length ? d.sitio : null;
  // Lo que ya dijo que no tiene se dictamina con su respuesta (firme) y no se le pide (H-43).
  const sin = loQueNoTiene(r, d);
  const noExiste = marcaQueNoExiste(d, sin);
  const sinLogo: Dictamen | null = sin.logo
    ? { camara: 'marca.logo', semaforo: 'rojo', resumen: 'Todavía no tienes logo: sin él, a tus clientes les cuesta reconocerte y recordarte.', evidencias: dueno(sin, 'logo'), firmeza: 'firme' }
    : null;
  const sinPublicaciones: Dictamen | null = sin.redes
    ? { camara: 'marca.plantillas', semaforo: 'rojo', resumen: 'Todavía no publicas en redes, así que no hay publicaciones con tu marca: te dejamos plantillas listas para cuando empieces.', evidencias: dueno(sin, 'redes'), firmeza: 'firme' }
    : null;
  // Sin página ni redes que mirar, lo único que puede mostrar sus colores es su logo: se pide eso (una sola vez).
  const nadaQueMirar = sin.redes && sin.pagina;
  return [
    registro,
    r.tiene('marca.nombre') && !nombreReal(r)
      ? { camara: 'marca.nombre', semaforo: 'gris', resumen: 'Todavía no le pones nombre a tu negocio.', porque: 'Todavía no le pones nombre a tu negocio: cuando lo elijas, revisamos que no se parezca a otra marca.', evidencias: [], firmeza: 'firme' }
      : null,
    r.tiene('marca.textos') ? dictamenTextos(r, d) : null,
    r.tiene('marca.manual') ? (dictamenManual(r, d) ?? noExiste.manual) : null,
    r.tiene('marca.logo') ? (dictamenLogo(d) ?? sinLogo ?? sinImagenes(d, 'marca.logo', PIDE_LOGO)) : null,
    r.tiene('marca.colores')
      ? sitioColores
        ? dictamenColores(d, sitioColores)
        : (noExiste.colores ??
          (nadaQueMirar
            ? sin.logo
              ? null
              : sinImagenes(d, 'marca.colores', PIDE_LOGO, { tipo: 'foto', porque: 'Si tienes logo, con él vemos tus colores.' })
            : sinImagenes(d, 'marca.colores', 'Mándame una captura de tu perfil o de tu página donde se vean tus colores')))
      : null,
    r.tiene('marca.plantillas') ? (sinPublicaciones ?? sinImagenes(d, 'marca.plantillas', 'Mándame una captura de tus últimas publicaciones')) : null,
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
