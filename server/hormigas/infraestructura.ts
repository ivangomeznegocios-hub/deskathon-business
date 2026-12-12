/**
 * HORMIGUITA DE INFRAESTRUCTURA · revisa página (y cómo carga en celular), cotizador, botón de WhatsApp,
 * liga única y dominio. Carril C.
 */
import type { Revisora } from '../tipos';
import { hayApify, type LecturaPerfilAmplia } from '../herramientas/apify';
import { dominioRegistrable, revisarDominio, type EstadoDominio } from '../herramientas/dominio';
import { esSubdominioGratis, type LecturaPaginaAmplia } from '../herramientas/pagina';
import { conTope, rastro, traer } from '../herramientas/red';
import { fechaLarga, sinAcentos, telefonoMx, telefonosEnTexto, formatoTelefono } from '../herramientas/texto';
import { correrRevisora, ev, nombreReal, parteImagen, seguro, type DefinicionRevisora, type Dictamen, type Revision } from './comun';
import { activosDe, asegurarRed, asegurarSitio, completarPerfil, lecturaRedVigente, perfilParaModelo, sitioParaModelo } from './lecturas';
import { capturasParaModelo, leerCapturas, type CapturaLeida } from './capturas';

interface DatosInfra {
  sitio: LecturaPaginaAmplia | null;
  sitioUrl: string | null;
  instagram: LecturaPerfilAmplia | null;
  tiktok: LecturaPerfilAmplia | null;
  facebook: LecturaPerfilAmplia | null;
  /** Dominio propio del sitio (si tiene). */
  dominio: EstadoDominio | null;
  /** Dirección de su página: el dominio (si no es prestado), aunque el registro no conteste. */
  hostSitio: string | null;
  dominioPropio: string | null;
  /** El dominio propio salió de lo que dijo el dueño ("Ya es mío"), no de su página. */
  dominioDelDueno?: boolean;
  /** Si no tiene: cómo están los dominios con su nombre. */
  candidatos: EstadoDominio[];
  capturas: CapturaLeida[];
  /** Hubo redes confirmadas que no se pudieron leer. */
  redesSinLeer: string[];
  /** A dónde lleva de verdad la liga de cada perfil (siguiendo redirecciones): liga → dirección final. */
  destinos: Record<string, string>;
}

const datos = new WeakMap<Revision, DatosInfra>();

const FRASES: Record<string, string> = {
  'infra.pagina': 'Midiendo tu página…',
  'infra.cotizador': 'Viendo cómo cotizas…',
  'infra.whatsapp': 'Probando tu WhatsApp…',
  'infra.liga': 'Revisando tus enlaces…',
  'infra.dominio': 'Buscando tu dominio…',
};

function slugNombre(nombre: string | null): string | null {
  if (!nombre) return null;
  const s = sinAcentos(nombre).replace(/&/g, 'y').replace(/[^a-z0-9]+/g, '');
  return s.length >= 3 ? s.slice(0, 40) : null;
}

function esLigaDeEnlaces(u: string): boolean {
  return /linktr\.ee|beacons\.ai|lnk\.bio|taplink|bio\.link|campsite\.bio|linkin\.bio|msha\.ke|later\.com\/|solo\.to|carrd\.co|allmylinks|withkoji|hoo\.be|direct\.me|linkbio|bento\.me/i.test(u);
}

function esWhatsapp(u: string): boolean {
  return /wa\.me\/|api\.whatsapp\.com|whatsapp\.com\/send|wa\.link|walink\.co|chat\.whatsapp\.com/i.test(u);
}

async function leer(r: Revision): Promise<void> {
  const d: DatosInfra = { sitio: null, sitioUrl: null, instagram: null, tiktok: null, facebook: null, dominio: null, hostSitio: null, dominioPropio: null, candidatos: [], capturas: [], redesSinLeer: [], destinos: {} };
  datos.set(r, d);
  // Los perfiles sin confirmar esperan a la página: si ella los enlaza, se leen como suyos.
  const pagina = seguro(r, 'Página', () => asegurarSitio(r, { velocidad: true }), { activo: null, lectura: null });
  const [capturas, sitio, ig, tt] = await Promise.all([
    seguro(r, 'Capturas', () => leerCapturas(r), [] as CapturaLeida[]),
    pagina,
    seguro(r, 'Instagram', () => asegurarRed(r, 'instagram', { sitio: pagina }), null),
    seguro(r, 'TikTok', () => asegurarRed(r, 'tiktok', { sitio: pagina }), null),
  ]);
  rastro('infraestructura', 'capturas, página y redes listas');
  d.capturas = capturas;
  d.sitio = sitio.lectura;
  d.sitioUrl = sitio.activo?.url ?? null;
  d.instagram = ig?.lectura ?? null;
  d.tiktok = tt?.lectura ?? null;
  // Facebook no se lee aquí: sirve lo que ya leyó otra hormiguita, solo si sigue siendo un perfil suyo.
  d.facebook = lecturaRedVigente(r, 'facebook');
  if (d.facebook) r.leida(d.facebook.url, d.facebook.nombre);
  for (const x of [ig, tt]) if (x?.activo && !x.lectura) d.redesSinLeer.push(x.red);

  // Dominio: el de su página o, si no tiene, cómo están los de su nombre.
  const host = (() => {
    try {
      return d.sitio?.abre ? new URL(d.sitio.urlFinal ?? d.sitio.url).hostname : d.sitioUrl ? new URL(d.sitioUrl).hostname : null;
    } catch {
      return null;
    }
  })();
  d.hostSitio = host;
  // La liga de sus perfiles: si es de otro dominio, se sigue para ver a dónde lleva (p. ej. .com.mx que manda a su .com).
  const ligas = [d.instagram, d.tiktok]
    .map((p) => (p?.enlaces ?? [])[0] ?? p?.enlace ?? null)
    .filter((u): u is string => !!u && /^https?:\/\//i.test(u) && !esLigaDeEnlaces(u) && !esWhatsapp(u));
  await Promise.all(
    [...new Set(ligas)].slice(0, 2).map(async (u) => {
      const x = await traer(u, { tiempoMs: 10_000, maxBytes: 150_000 });
      if (x.ok && x.estado < 400 && x.url !== u) {
        d.destinos[u] = x.url;
        r.leida(x.url, null);
        r.nota(`La liga ${u} lleva a ${x.url}.`);
      }
    }),
  );
  // Una dirección prestada (wixsite, negocio.site…) no es su dominio: ni se consulta su registro. Si el dueño ya nos
  // dijo "Ya es mío" de un dominio (la plática lo guarda en `notas.dominio_propio`), ese es el suyo: se revisa su registro
  // y no se vuelve a avisar que está ocupado.
  const delDueno = dominioRegistrable(r.ctx.negocio.perfil.notas?.dominio_propio ?? '');
  d.dominioPropio = host && !esSubdominioGratis(host) ? dominioRegistrable(host) : delDueno;
  d.dominioDelDueno = !!delDueno && d.dominioPropio === delDueno;
  if (r.tiene('infra.dominio') || r.tiene('infra.pagina')) {
    // Con tope: si el registro no contesta, el dominio queda sin confirmar (nunca se inventa).
    const tope = Math.max(8_000, Math.min(30_000, r.ctx.quedaMs() - 120_000));
    if (d.dominioPropio) {
      const dom = d.dominioPropio;
      if (dom) {
        await r.avance('Buscando tu dominio…');
        d.dominio = await seguro(r, 'Dominio', () => conTope(revisarDominio(dom), tope, null), null);
        if (!d.dominio) r.nota(`Dominio ${dom}: el registro no contestó a tiempo.`);
      }
    } else {
      const slug = slugNombre(nombreReal(r));
      if (slug) {
        await r.avance('Buscando dominios libres…');
        const revisados = await seguro(r, 'Dominios', () => conTope(Promise.all([`${slug}.com.mx`, `${slug}.mx`, `${slug}.com`].map((x) => revisarDominio(x))), tope, null), null);
        d.candidatos = revisados ?? [];
        if (!revisados) r.nota('Dominios: el registro no contestó a tiempo.');
      }
    }
    if (d.dominio) r.nota(`Dominio ${d.dominio.dominio}: ${d.dominio.estado}${d.dominio.registrador ? `, con ${d.dominio.registrador}` : ''}${d.dominio.vence ? `, vence ${d.dominio.vence}` : ''}.`);
    for (const c of d.candidatos) r.nota(`Dominio ${c.dominio}: ${c.estado}.`);
    for (const x of [d.dominio, ...d.candidatos]) if (x?.fuenteUrl) r.leida(x.fuenteUrl, `Registro de ${x.dominio}`);
  }
  rastro('infraestructura', 'dominio listo');
  await completarPerfil(r, { sitio: d.sitio, redes: [d.instagram, d.tiktok, d.facebook] });
  rastro('infraestructura', 'perfil completado');
}

/* ───────────── Dictámenes ───────────── */

function citaSitio(s: LecturaPaginaAmplia): string {
  const partes = [s.titulo ? `Título: "${s.titulo}"` : 'Sin título', s.descripcion ? `descripción: "${s.descripcion.slice(0, 160)}"` : 'sin descripción para Google'];
  return `${partes.join('; ')}.`;
}

function dictamenPagina(r: Revision, d: DatosInfra): Dictamen | null {
  const fecha = r.fecha;
  if (!d.sitioUrl) {
    const otros = [d.instagram, d.tiktok, d.facebook].filter((x): x is LecturaPerfilAmplia => !!x);
    const ligas = otros.flatMap((x) => x.enlaces ?? []).filter((u) => !esWhatsapp(u) && !/instagram|facebook|tiktok/i.test(u));
    return {
      camara: 'infra.pagina',
      semaforo: 'rojo',
      resumen: 'No encontramos una página de tu negocio: hoy quien te busca solo llega a tus redes o a tu ficha.',
      detalle: ligas.length ? `En tus perfiles aparece esta liga: ${ligas[0]}. Si es tu página, dímelo y la reviso.` : undefined,
      evidencias: [ev.medicion('Revisión de tus enlaces', `Revisamos los enlaces que nos diste y lo que encontró la Gerenta, ${fecha}: ninguno es una página propia.`)],
      firmeza: 'sugerido',
    };
  }
  const s = d.sitio;
  if (!s || !s.abre) {
    // Solo se afirma que no abre si la falla es clara (la página contestó con un problema) o se repitió.
    const dosVeces = (s?.intentos ?? 1) >= 2;
    if (!s || (s.estadoHttp == null && !dosVeces)) {
      return {
        camara: 'infra.pagina',
        semaforo: 'gris',
        resumen: `Tu página ${d.sitioUrl} no respondió esta vez; necesito volver a probarla.`,
        porque: 'Tu página no respondió cuando la probamos; necesito volver a probarla antes de decirte algo.',
        evidencias: [],
        firmeza: 'sugerido',
      };
    }
    return {
      camara: 'infra.pagina',
      semaforo: 'rojo',
      resumen: `Tu página ${d.sitioUrl} no abrió cuando la probamos${dosVeces ? ' (lo intentamos dos veces)' : ''}: así, quien la visite no ve nada.`,
      evidencias: [ev.medicion('Prueba de tu página', `Abrimos ${d.sitioUrl} el ${fecha}${dosVeces ? ', dos veces' : ''}: ${s.motivo ?? 'no respondió'}`, d.sitioUrl)],
      firmeza: 'sugerido',
    };
  }
  const url = s.urlFinal ?? s.url;
  const evid = [ev.enlace('Tu página', url, citaSitio(s))];
  if (s.velocidadMovil != null && s.medicion) {
    evid.push(ev.medicion('Velocidad en celular (PageSpeed de Google)', `Medición del ${fecha} en celular: ${s.velocidadMovil} de 100${s.segundosCarga != null ? `; lo principal aparece a los ${s.segundosCarga} s` : ''}${s.medicion.pesoTotalKb ? `; pesa ${Math.round(s.medicion.pesoTotalKb / 102.4) / 10} MB` : ''}.`, s.medicion.fuenteUrl));
  }
  if (s.capturaId) evid.push(ev.captura(`Así se ve tu página en celular (${fecha})`, s.capturaId, 'Captura tomada al medir la página en celular.'));
  if (s.senales.enConstruccion) {
    return { camara: 'infra.pagina', semaforo: 'rojo', resumen: 'Tu página dice que está en construcción o sin contenido: hoy no le sirve a quien la visita.', evidencias: evid, firmeza: 'sugerido' };
  }
  const problemas: string[] = [];
  const bien: string[] = [];
  if (!s.https) problemas.push('no tiene candado de seguridad (https)');
  else bien.push('tiene candado de seguridad');
  if (!s.vistaMovil) problemas.push('no está hecha para verse en celular');
  else bien.push('se adapta al celular');
  if (s.velocidadMovil != null) {
    if (s.velocidadMovil < 50) problemas.push(`carga lento en celular (${s.velocidadMovil} de 100${s.segundosCarga ? `, ${s.segundosCarga} s` : ''})`);
    else bien.push(`carga bien en celular (${s.velocidadMovil} de 100)`);
  }
  if (!s.titulo && !s.descripcion) problemas.push('le falta el título y la descripción para salir bien en Google');
  else if (!s.titulo) problemas.push('le falta el título para salir bien en Google');
  else if (!s.descripcion) problemas.push('le falta la descripción que muestra Google debajo de tu nombre');
  if (s.subdominioGratis) problemas.push('vive en una dirección prestada, no en un dominio tuyo');
  const lento = s.velocidadMovil != null && s.velocidadMovil < 30;
  const semaforo = (!s.vistaMovil && (lento || !s.https)) ? 'rojo' : problemas.length ? 'amarillo' : 'verde';
  const resumen =
    semaforo === 'verde'
      ? `Tu página abre bien: ${bien.join(', ')}.`
      : `Tu página abre, pero ${problemas.join('; ')}.${bien.length ? ` Lo bueno: ${bien.join(', ')}.` : ''}`;
  return {
    camara: 'infra.pagina',
    semaforo,
    resumen,
    detalle: s.velocidadMovil == null ? 'Hoy no pudimos medir la velocidad en celular; lo demás sí se revisó.' : undefined,
    evidencias: evid,
    firmeza: 'sugerido',
  };
}

function dictamenCotizador(r: Revision, d: DatosInfra): Dictamen | null {
  const s = d.sitio?.abre ? d.sitio : null;
  if (s) {
    const url = s.urlFinal ?? s.url;
    if (s.senales.tienda) return { camara: 'infra.cotizador', semaforo: 'verde', resumen: 'En tu página los clientes ven productos y pueden comprar sin tener que llamarte.', evidencias: [ev.enlace('Tu página', url, 'La página tiene carrito o botón de compra.')], firmeza: 'sugerido' };
    if (s.senales.cotiza && s.formularios > 0) return { camara: 'infra.cotizador', semaforo: 'verde', resumen: 'Tu página tiene un formulario para pedir cotización sin llamarte.', evidencias: [ev.enlace('Tu página', url, 'La página invita a cotizar y tiene un formulario.')], firmeza: 'sugerido' };
    if (s.senales.precios) return { camara: 'infra.cotizador', semaforo: 'amarillo', resumen: 'Tu página muestra precios, pero no hay una forma de pedir cotización de lo que el cliente necesita.', evidencias: [ev.enlace('Tu página', url, 'Se ven precios escritos, sin formulario ni cotizador.')], firmeza: 'sugerido' };
    if (s.formularios > 0 || s.senales.agenda) return { camara: 'infra.cotizador', semaforo: 'amarillo', resumen: 'Tu página tiene un formulario de contacto, pero no un cotizador: el cliente no sabe qué datos darte para recibir precio.', evidencias: [ev.enlace('Tu página', url, 'Hay formulario de contacto; no hay cotizador ni precios.')], firmeza: 'sugerido' };
    if (s.whatsapp || s.telefonos.length) return { camara: 'infra.cotizador', semaforo: 'rojo', resumen: 'Para saber un precio, hoy el cliente tiene que llamarte o escribirte: tu página no tiene cotizador.', evidencias: [ev.enlace('Tu página', url, 'Sin precios, sin formulario de cotización; solo datos de contacto.')], firmeza: 'sugerido' };
    return { camara: 'infra.cotizador', semaforo: 'rojo', resumen: 'Tu página no tiene forma de pedir precio ni cotización.', evidencias: [ev.enlace('Tu página', url, 'Sin precios, sin formulario y sin cotizador.')], firmeza: 'sugerido' };
  }
  // Tiene página, pero no se pudo abrir: no se sabe si tiene cotizador.
  if (d.sitioUrl) {
    return { camara: 'infra.cotizador', semaforo: 'gris', resumen: 'No pude abrir tu página para ver si tiene cotizador.', porque: 'No pude abrir tu página para ver si tiene cotizador.', evidencias: [], firmeza: 'sugerido' };
  }
  const ig = d.instagram;
  if (ig?.descripcion) {
    const pideMensaje = /precio|cotiza|informes|pedidos?|dm|inbox|mensaje|whats/i.test(ig.descripcion);
    return {
      camara: 'infra.cotizador',
      semaforo: 'rojo',
      resumen: pideMensaje ? 'Hoy un cliente tiene que mandarte mensaje para saber cuánto cuesta: no hay un cotizador.' : 'No hay una forma de pedir precio sin escribirte o llamarte.',
      evidencias: [ev.enlace('Instagram', ig.url, `Tu descripción dice: "${ig.descripcion.slice(0, 160)}".`)],
      firmeza: 'sugerido',
    };
  }
  return {
    camara: 'infra.cotizador',
    semaforo: 'rojo',
    resumen: 'No encontramos una forma de pedir precio sin llamarte: no hay página ni cotizador.',
    evidencias: [ev.medicion('Revisión de tus enlaces', `Revisamos tus enlaces confirmados el ${r.fecha}: no hay página ni cotizador en línea.`)],
    firmeza: 'sugerido',
  };
}

function dictamenWhatsapp(r: Revision, d: DatosInfra): Dictamen | null {
  const s = d.sitio?.abre ? d.sitio : null;
  const tuyo = telefonoMx(r.ctx.negocio.whatsapp);
  if (s?.whatsapp) {
    const num = /wa\.me\/(\d+)/.exec(s.whatsapp)?.[1];
    const t = telefonoMx(num);
    const distinto = tuyo && t && tuyo !== t;
    return {
      camara: 'infra.whatsapp',
      semaforo: distinto ? 'amarillo' : 'verde',
      resumen: distinto
        ? `Tu página tiene botón de WhatsApp, pero lleva al ${formatoTelefono(t)} y tú nos diste el ${formatoTelefono(tuyo)}.`
        : 'Desde tu página te pueden escribir por WhatsApp en un toque.',
      evidencias: [ev.enlace('Tu página', s.urlFinal ?? s.url, `Tiene una liga a WhatsApp${t ? ` (${formatoTelefono(t)})` : ''}.`)],
      firmeza: 'sugerido',
      alertas: distinto ? [{ tipo: 'datos_distintos', titulo: 'Tu WhatsApp es distinto en tu página', texto: `El botón de tu página lleva al ${formatoTelefono(t)}; el número que nos diste es ${formatoTelefono(tuyo)}.`, fuenteUrl: s.urlFinal ?? s.url }] : undefined,
    };
  }
  const perfiles = [d.instagram, d.tiktok, d.facebook].filter((x): x is LecturaPerfilAmplia => !!x);
  const conLiga = perfiles.find((x) => (x.enlaces ?? []).some(esWhatsapp));
  if (conLiga) {
    return {
      camara: 'infra.whatsapp',
      semaforo: s ? 'amarillo' : 'verde',
      resumen: s
        ? `En tu ${conLiga.red === 'instagram' ? 'Instagram' : conLiga.red === 'tiktok' ? 'TikTok' : 'Facebook'} hay liga a WhatsApp, pero en tu página no hay botón para escribirte.`
        : `Desde tu ${conLiga.red === 'instagram' ? 'Instagram' : conLiga.red === 'tiktok' ? 'TikTok' : 'Facebook'} te pueden escribir por WhatsApp en un toque.`,
      evidencias: [ev.enlace(conLiga.red === 'instagram' ? 'Instagram' : conLiga.red === 'tiktok' ? 'TikTok' : 'Facebook', conLiga.url, `La liga de tu perfil lleva a WhatsApp: ${(conLiga.enlaces ?? []).find(esWhatsapp)}.`)],
      firmeza: 'sugerido',
    };
  }
  const escrito = perfiles.find((x) => x.descripcion && telefonosEnTexto(x.descripcion).length);
  if (escrito || s?.telefonos.length) {
    const fuente = escrito ? { nombre: escrito.red === 'instagram' ? 'Instagram' : escrito.red === 'tiktok' ? 'TikTok' : 'Facebook', url: escrito.url, cita: `Tu número aparece escrito: "${escrito.descripcion?.slice(0, 140)}".` } : { nombre: 'Tu página', url: (s as LecturaPaginaAmplia).urlFinal ?? (s as LecturaPaginaAmplia).url, cita: `Tu teléfono aparece escrito (${s?.telefonos[0]}), sin botón de WhatsApp.` };
    return {
      camara: 'infra.whatsapp',
      semaforo: 'amarillo',
      resumen: 'Tu número aparece escrito, pero no hay botón para escribirte por WhatsApp en un toque.',
      evidencias: [ev.enlace(fuente.nombre, fuente.url, fuente.cita)],
      firmeza: 'sugerido',
    };
  }
  if (d.redesSinLeer.length && !s) return null;
  if (!s && perfiles.length === 0) {
    // No se pudo leer nada suyo: si tiene página o redes, no se afirma nada; si no tiene nada en internet, sí.
    if (d.sitioUrl || activosDe(r, ['instagram', 'facebook', 'tiktok']).length) {
      return { camara: 'infra.whatsapp', semaforo: 'gris', resumen: 'No pude abrir tu página ni tus perfiles para buscar tu botón de WhatsApp.', porque: 'No pude abrir tu página ni tus perfiles para buscar tu botón de WhatsApp.', evidencias: [], firmeza: 'sugerido' };
    }
    return {
      camara: 'infra.whatsapp',
      semaforo: 'rojo',
      resumen: tuyo ? 'Tienes WhatsApp, pero en internet no hay un botón para escribirte en un toque: todavía no tienes página ni perfiles con esa liga.' : 'En internet no hay un botón para escribirte por WhatsApp: todavía no tienes página ni perfiles con esa liga.',
      evidencias: [ev.medicion('Revisión de tus enlaces', `Revisamos tus enlaces confirmados el ${r.fecha}: no hay página ni perfiles con liga a WhatsApp.`), ...(tuyo ? [ev.dueno(`Tu WhatsApp: ${formatoTelefono(tuyo)}.`)] : [])],
      firmeza: 'sugerido',
    };
  }
  // Solo se nombra lo que de verdad se revisó.
  const donde = s && perfiles.length ? 'ni en tu página ni en tus perfiles' : s ? 'en tu página' : 'en tus perfiles';
  const nombreRed = (x: string) => (x === 'instagram' ? 'Instagram' : x === 'tiktok' ? 'TikTok' : 'Facebook');
  const sinLeer = d.redesSinLeer.map(nombreRed);
  const revisado = [s ? 'tu página' : null, ...perfiles.map((x) => `tu ${nombreRed(x.red)}`)].filter((x): x is string => !!x);
  const revisadoTexto = revisado.length > 1 ? `${revisado.slice(0, -1).join(', ')} y ${revisado[revisado.length - 1]}` : revisado[0] ?? 'tus enlaces confirmados';
  return {
    camara: 'infra.whatsapp',
    semaforo: 'rojo',
    resumen: tuyo ? `Tienes WhatsApp, pero no hay un botón para escribirte en un toque ${donde === 'en tu página' ? 'desde tu página' : donde}.` : `No encontramos un botón para escribirte por WhatsApp ${donde}.`,
    detalle: sinLeer.length ? `Tu ${sinLeer.join(' ni tu ')} no lo pude leer; si ahí tienes la liga, cuéntame.` : undefined,
    evidencias: [
      ...(s ? [ev.enlace('Tu página', s.urlFinal ?? s.url, `Revisamos todos los enlaces de tu página el ${r.fecha}: ninguno lleva a WhatsApp.`)] : []),
      ev.medicion('Revisión de tus enlaces', `Revisamos ${revisadoTexto} el ${r.fecha}: ninguna liga a WhatsApp.`),
      ...(tuyo ? [ev.dueno(`Tu WhatsApp: ${formatoTelefono(tuyo)}.`)] : []),
    ],
    firmeza: 'sugerido',
  };
}

function dictamenLiga(r: Revision, d: DatosInfra): Dictamen | null {
  const perfiles = [d.instagram, d.tiktok].filter((x): x is LecturaPerfilAmplia => !!x);
  if (perfiles.length === 0) {
    const enSitio = (d.sitio?.redes ?? []).filter((u) => /instagram\.com|tiktok\.com/i.test(u));
    if (!d.redesSinLeer.length && enSitio.length) {
      return {
        camara: 'infra.liga',
        semaforo: 'gris',
        resumen: 'Tu página enlaza a tus redes, pero no las tengo confirmadas como tuyas para revisar su liga.',
        evidencias: [],
        firmeza: 'sugerido',
        necesita: { tipo: 'captura', texto: 'Mándame una captura de tu perfil de Instagram o TikTok donde se vea tu descripción y tu liga' },
        porque: 'No tengo tus perfiles confirmados para ver qué liga tienes.',
      };
    }
    if (d.redesSinLeer.length) {
      return {
        camara: 'infra.liga',
        semaforo: 'gris',
        resumen: 'No pude leer tu perfil para ver qué liga tienes.',
        evidencias: [],
        firmeza: 'firme',
        necesita: { tipo: 'captura', texto: `Mándame una captura de tu perfil de ${d.redesSinLeer[0] === 'instagram' ? 'Instagram' : 'TikTok'} donde se vea tu descripción y tu liga` },
      };
    }
    // Tiene página pero no abrió: no se sabe si ahí enlaza sus redes.
    if (d.sitioUrl && !d.sitio?.abre) {
      return {
        camara: 'infra.liga',
        semaforo: 'gris',
        resumen: 'No pude abrir tu página para ver tus redes y su liga.',
        porque: 'No pude abrir tu página para ver tus redes y su liga.',
        evidencias: [],
        firmeza: 'sugerido',
        necesita: { tipo: 'dato', texto: 'Pásame el enlace de tu Instagram o tu TikTok (o una captura de tu perfil donde se vea tu liga)' },
      };
    }
    return {
      camara: 'infra.liga',
      semaforo: 'rojo',
      resumen: 'No encontramos perfiles tuyos en Instagram ni en TikTok: cuando los abras, en tu descripción va una liga que junte todo lo tuyo.',
      evidencias: [ev.medicion('Revisión de tus perfiles', `Revisamos tus perfiles confirmados el ${r.fecha}: no hay Instagram ni TikTok con liga.`)],
      firmeza: 'sugerido',
    };
  }
  const nombre = (x: LecturaPerfilAmplia) => (x.red === 'instagram' ? 'Instagram' : 'TikTok');
  const sinLiga = perfiles.filter((x) => !(x.enlaces ?? []).length && !x.enlace);
  const conLiga = perfiles.filter((x) => (x.enlaces ?? []).length || x.enlace);
  if (conLiga.length === 0) {
    return {
      camara: 'infra.liga',
      semaforo: 'rojo',
      resumen: `Tu ${sinLiga.map(nombre).join(' y tu ')} no ${sinLiga.length > 1 ? 'tienen' : 'tiene'} liga: quien te ve no tiene a dónde ir para pedirte.`,
      evidencias: sinLiga.map((x) => ev.enlace(nombre(x), x.url, 'Descripción sin liga.')),
      firmeza: 'sugerido',
    };
  }
  const x = conLiga[0];
  const liga = (x.enlaces ?? [])[0] ?? (x.enlace as string);
  const destino = d.destinos[liga] ?? liga;
  const sitioPropio = d.sitio?.abre && (() => {
    try {
      return new URL(destino).hostname.replace(/^www\./, '') === new URL(d.sitio.urlFinal ?? d.sitio.url).hostname.replace(/^www\./, '');
    } catch {
      return false;
    }
  })();
  // El perfil muestra la liga; a dónde lleva se mide aparte (lo que el perfil no dice no se le atribuye).
  const evidencias = [
    ev.enlace(nombre(x), x.url, `Liga del perfil: ${liga}.`),
    ...(destino !== liga ? [ev.medicion('Seguimos la liga', `El ${r.fecha} abrimos ${liga}: lleva a ${destino}.`, destino)] : []),
  ];
  const varias = (x.enlaces ?? []).length > 1;
  if (esLigaDeEnlaces(liga) || sitioPropio || varias) {
    return {
      camara: 'infra.liga',
      semaforo: sinLiga.length ? 'amarillo' : 'verde',
      resumen: sinLiga.length
        ? `Tu ${nombre(x)} tiene una liga que junta lo tuyo, pero tu ${sinLiga.map(nombre).join(' y ')} no.`
        : sitioPropio
          ? `Tu ${nombre(x)} tiene una liga que lleva a tu página.`
          : `Tu ${nombre(x)} tiene una liga que lleva a lo tuyo.`,
      evidencias,
      firmeza: 'sugerido',
    };
  }
  return {
    camara: 'infra.liga',
    semaforo: 'amarillo',
    resumen: esWhatsapp(liga) ? `La liga de tu ${nombre(x)} solo lleva a WhatsApp; conviene una que junte tu página, tu WhatsApp y tus redes.` : `Tu ${nombre(x)} tiene una sola liga; conviene una que junte todo lo tuyo.`,
    evidencias,
    firmeza: 'sugerido',
  };
}

function dictamenDominio(r: Revision, d: DatosInfra): Dictamen | null {
  const fecha = r.fecha;
  if (d.dominio) {
    const x = d.dominio;
    const fuente = x.como === 'whois' ? 'Registro de dominios de México (NIC México)' : 'Registro oficial de dominios';
    if (x.estado !== 'ocupado') {
      return {
        camara: 'infra.dominio',
        semaforo: 'gris',
        resumen: `No pude confirmar el registro de ${x.dominio}.`,
        evidencias: [],
        firmeza: 'firme',
        necesita: { tipo: 'dato', texto: '¿Con qué empresa pagas tu dominio (por ejemplo GoDaddy, Akky o Wix)?' },
      };
    }
    const dias = x.vence ? Math.floor((Date.parse(x.vence) - Date.now()) / 86_400_000) : null;
    const porVencer = dias != null && dias < 60;
    const titular = x.titular && !/redacted|privacy|proxy|dns admin|whois|private|protected|withheld/i.test(x.titular) ? x.titular.replace(/\.+$/, '') : null;
    const vence = x.vence ? fechaLarga(`${x.vence}T12:00:00Z`) : null;
    const creado = x.creado ? fechaLarga(`${x.creado}T12:00:00Z`) : null;
    return {
      camara: 'infra.dominio',
      semaforo: porVencer ? 'amarillo' : 'verde',
      resumen: porVencer
        ? `Tienes dominio propio (${x.dominio}), pero vence el ${vence}: renuévalo para no perder tu página.`
        : `Tienes dominio propio: ${x.dominio}${vence ? `, pagado hasta el ${vence}` : ''}.`,
      detalle: titular ? `Aparece registrado a nombre de "${titular}". Si no eres tú ni tu empresa, pídele a quien lo registró que te lo pase a tu nombre.` : 'El registro no muestra a nombre de quién está; revísalo en la cuenta donde pagas el dominio.',
      evidencias: [
        ev.medicion(fuente, `Consulta del ${fecha} de ${x.dominio}: registrado${x.registrador ? ` con ${x.registrador}` : ''}${creado ? ` desde el ${creado}` : ''}${vence ? `, vence el ${vence}` : ''}${titular ? `, a nombre de ${titular}` : ''}.`, x.fuenteUrl),
        ...(d.dominioDelDueno ? [ev.dueno(`Nos dijiste que ${x.dominio} es tuyo.`)] : []),
      ],
      firmeza: 'firme',
    };
  }
  if (d.hostSitio && esSubdominioGratis(d.hostSitio)) {
    const host = d.hostSitio;
    return {
      camara: 'infra.dominio',
      semaforo: 'amarillo',
      resumen: `Tu página vive en una dirección prestada (${host}); con un dominio propio te ves más formal y es tuyo.`,
      evidencias: [
        d.sitio?.abre ? ev.enlace('Tu página', d.sitio.urlFinal ?? d.sitio.url, `Dirección: ${host}.`) : ev.medicion('Tu enlace', `El enlace de tu página es de ${host}, una dirección prestada.`),
      ],
      firmeza: 'firme',
    };
  }
  if (d.dominioPropio) {
    // Nos dijo que el dominio es suyo y el registro no contestó: vale lo que dijo (no se le vuelve a preguntar).
    if (d.dominioDelDueno) {
      return {
        camara: 'infra.dominio',
        semaforo: 'verde',
        resumen: `Tienes dominio propio: ${d.dominioPropio}.`,
        detalle: 'Esta vez el registro de dominios no contestó y no pude ver hasta cuándo está pagado: revísalo en la cuenta donde pagas el dominio.',
        evidencias: [ev.dueno(`Nos dijiste que ${d.dominioPropio} es tuyo.`)],
        firmeza: 'firme',
      };
    }
    // Su página está en un dominio propio, pero el registro no contestó: lo que se ve se dice; lo demás no se inventa.
    if (d.sitio?.abre) {
      return {
        camara: 'infra.dominio',
        semaforo: 'verde',
        resumen: `Tu página está en tu propio dominio: ${d.dominioPropio}.`,
        detalle: 'Esta vez el registro de dominios no contestó y no pude ver hasta cuándo está pagado: revísalo en la cuenta donde pagas el dominio.',
        evidencias: [ev.enlace('Tu página', d.sitio.urlFinal ?? d.sitio.url, `Dirección: ${d.hostSitio}.`)],
        firmeza: 'firme',
      };
    }
    return {
      camara: 'infra.dominio',
      semaforo: 'gris',
      resumen: `No pude confirmar tu dominio (${d.dominioPropio}) esta vez.`,
      evidencias: [],
      firmeza: 'firme',
      necesita: { tipo: 'dato', texto: '¿Con qué empresa pagas tu dominio (por ejemplo GoDaddy, Akky o Wix)?' },
    };
  }
  const libres = d.candidatos.filter((c) => c.estado === 'parece_libre');
  const ocupados = d.candidatos.filter((c) => c.estado === 'ocupado');
  const cita = d.candidatos.length
    ? `Consulta del ${fecha}: ${d.candidatos.map((c) => `${c.dominio} ${c.estado === 'parece_libre' ? 'parece libre' : c.estado === 'ocupado' ? 'ya está registrado' : 'sin confirmar'}`).join('; ')}.`
    : `Revisamos tus enlaces confirmados el ${fecha}: no hay dominio propio.`;
  return {
    camara: 'infra.dominio',
    semaforo: 'rojo',
    resumen: `No encontramos un dominio propio tuyo.${libres.length ? ` Buena noticia: ${libres[0].dominio} parece libre.` : ''}`,
    detalle: ocupados.length ? `Ojo: ${ocupados.map((c) => c.dominio).join(', ')} ya ${ocupados.length > 1 ? 'están registrados' : 'está registrado'} por alguien.` : undefined,
    evidencias: [ev.medicion('Consulta de dominios', cita, d.candidatos.find((c) => c.fuenteUrl)?.fuenteUrl ?? null)],
    firmeza: 'firme',
    alertas: ocupados.length
      ? [
          libres.length === 0
            ? { tipo: 'dominio_ocupado', titulo: 'Los dominios con tu nombre ya están ocupados', texto: `${ocupados.map((c) => c.dominio).join(', ')} ya están registrados. Te sugerimos otras opciones en tu ficha de dominios.` }
            : {
                tipo: 'dominio_ocupado',
                titulo: `${ocupados.map((c) => c.dominio).join(' y ')} ya ${ocupados.length > 1 ? 'tienen' : 'tiene'} dueño`,
                texto: `Si no ${ocupados.length > 1 ? 'son tuyos' : 'es tuyo'}, quien escriba tu nombre así llega a otro lado: asegura ${libres[0].dominio} cuanto antes. Si sí ${ocupados.length > 1 ? 'son tuyos' : 'es tuyo'}, pásanos el enlace.`,
              },
        ]
      : undefined,
  };
}

async function dictaminar(r: Revision): Promise<(Dictamen | null)[]> {
  const d = datos.get(r);
  if (!d) return [];
  return [
    r.tiene('infra.pagina') ? dictamenPagina(r, d) : null,
    r.tiene('infra.cotizador') ? dictamenCotizador(r, d) : null,
    r.tiene('infra.whatsapp') ? dictamenWhatsapp(r, d) : null,
    r.tiene('infra.liga') ? dictamenLiga(r, d) : null,
    r.tiene('infra.dominio') ? dictamenDominio(r, d) : null,
  ];
}

const CRITERIOS = `- infra.pagina: verde si abre, tiene candado (https), se ve bien en celular, carga razonable (60+ de 100 o < 4 s) y en 5 segundos se entiende qué vende y cómo pedirlo. Amarillo si abre pero falla en algo de eso. Rojo si no tiene página, no abre, está en construcción o no sirve en celular. Si no hay página confirmada, puedes buscar "<nombre del negocio> <ciudad>" para ver si existe una página suya; menciónala en el hallazgo solo si coincide su teléfono, su WhatsApp o su dirección con lo confirmado (y aun así no la des por confirmada: pídele al dueño que te diga si es suya). Si solo se llama parecido, no la tomes como suya.
- infra.cotizador: verde si un cliente puede pedir precio o comprar sin llamar (cotizador, formulario de cotización, tienda o precios claros con forma de pedir). Amarillo si solo hay formulario genérico o precios sueltos. Rojo si hay que escribir o llamar para saber cualquier precio. Nunca inventes precios.
- infra.whatsapp: verde si desde su página o perfiles hay una liga directa a WhatsApp (wa.me). Amarillo si el número solo está escrito o el botón lleva a otro número. Rojo si no hay forma de escribirle por WhatsApp en un toque.
- infra.liga: verde si sus perfiles tienen una liga que junta lo suyo (página propia o liga de enlaces). Amarillo si la liga solo lleva a WhatsApp o falta en alguna red. Rojo si no hay liga.
- infra.dominio: lo medido en el registro oficial es firme; no lo contradigas.`;

async function agente(r: Revision) {
  const d = datos.get(r);
  if (!d) return null;
  const material = [
    { tipo: 'texto' as const, texto: `Página:\n${JSON.stringify(sitioParaModelo(d.sitio))}` },
    { tipo: 'texto' as const, texto: `Instagram:\n${JSON.stringify(perfilParaModelo(d.instagram))}\nTikTok:\n${JSON.stringify(perfilParaModelo(d.tiktok))}\nFacebook:\n${JSON.stringify(perfilParaModelo(d.facebook))}` },
    { tipo: 'texto' as const, texto: `Dominio:\n${JSON.stringify({ propio: d.dominio, conSuNombre: d.candidatos })}` },
    ...(Object.keys(d.destinos).length
      ? [{ tipo: 'texto' as const, texto: `A dónde llevan de verdad las ligas de sus perfiles (siguiendo redirecciones): ${Object.entries(d.destinos).map(([a, b]) => `${a} → ${b}`).join('; ')}. Si llega a su página, la liga sí lleva a su página.` }]
      : []),
    ...(await parteImagen(r, d.sitio?.capturaId, 'Así se ve su página en celular')),
    ...(await capturasParaModelo(r, d.capturas)),
  ];
  return {
    criterios: CRITERIOS,
    material,
    web: activosDe(r, 'sitio').length ? { buscar: 2, leer: 3 } : { buscar: 3, leer: 3 },
    maxPasos: 18,
  };
}

const DEFINICION: DefinicionRevisora = { hormiga: 'infraestructura', frases: FRASES, leer, dictaminar, agente };

export const revisarInfraestructura: Revisora = async (ctx) => {
  await correrRevisora(ctx, DEFINICION);
};

/** Solo para pruebas. */
export const _infra = { slugNombre, esLigaDeEnlaces, hayApify };
