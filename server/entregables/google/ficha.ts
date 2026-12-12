/**
 * Constructora P0 (imprescindible): `ficha_google`
 * Ficha de Google Business Profile lista para copiar: nombre, categoría, descripción (≤ 750),
 * servicios y pasos para pegarla o crearla desde cero.
 *
 * Segunda vuelta (F2):
 * - Nada de la frase cruda del dueño: la oferta se limpia ("Vendo pasteles…, se llama…" → "pasteles para bodas").
 * - Servicios: solo los confirmados (o lo que el dueño dijo que hace). Sin atributos de relleno.
 * - Teléfono: si en internet aparecen números distintos, se marca pendiente y se dice dónde está cada uno.
 * - Dirección: si solo sabemos la ciudad, se dice así (y cómo usar "zona de servicio").
 * - La IA solo redacta la descripción; si falla, se arma por código con los datos confirmados.
 * - Solo se habla de "tu ficha" si está confirmada como suya (activo, enlace del dueño o lectura confirmada).
 *   Si no, se entrega lista para crear; una ficha parecida que no coincide se menciona, nunca se da por suya.
 */
import { z } from 'zod';
import type { BloqueVista } from '../../../shared/contrato';
import type { Constructora, ContextoConstruccion, ResultadoConstruccion } from '../../tipos';
import { REGLAS_COMUNES_F, construirResumenDatos, guardarArchivoTexto, truncar, unirListaEs, urlPrincipalNegocio } from '../redes/comun';
import { crearMiniaturaMarca } from '../redes/imagenes';
import { describirFichaParecida, enlacesMapsDelDueno, fichaSinConfirmar, yaSePidioLaFicha } from '../redes/fichaPropia';
import { dibujarFicha } from './dibujos';
import { comoTeVeGoogleHoy } from './hoy';
import { type DatosBase, categoriaGoogleSugerida, datosBase, normalizar, telefonoDelDueno, telefonosLeidos, yaDiceConQuien } from '../redes/negocio';
import { AVISO_RESPALDO, generarConRespaldo, limpiarTexto } from '../redes/seguro';
import { respuestaTelefonos } from '../../hormigas/respuestas';

const EsquemaFichaGoogle = z.object({
  descripcion: z
    .string()
    .describe('Descripción para Google: 400 a 700 caracteres (nunca más de 750), 3 a 5 frases, sin enlaces, sin teléfonos, sin promociones.'),
  categoriasSecundarias: z.array(z.string()).describe('0 a 2 categorías de Google en español que de verdad apliquen; vacío si no estás seguro.'),
});

type DatoFicha = z.infer<typeof EsquemaFichaGoogle>;

function minusculaInicial(t: string): string {
  return /^[A-ZÁÉÍÓÚÑ]{2,}/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1);
}

function descripcionPorCodigo(ctx: ContextoConstruccion, base: DatosBase): string {
  const productos = base.productos.slice(0, 5).map(minusculaInicial);
  const partes = [
    base.tieneNombre ? `${base.nombre} ofrece ${base.oferta}${base.enCiudad}.` : `${base.ofertaTitulo}${base.enCiudad}: a eso nos dedicamos.`,
    productos.length > 1 ? `Entre lo que hacemos: ${unirListaEs(productos)}.` : '',
    base.esEmpresas && !yaDiceConQuien(base.oferta, base.vocab.publico) ? `Trabajamos con ${base.vocab.publico}.` : '',
    base.eslogan ? `${base.eslogan.replace(/\.+$/, '')}.` : '',
    ctx.negocio.whatsapp ? 'Escríbenos por WhatsApp para pedir informes o cotizar.' : 'Mándanos mensaje para pedir informes o cotizar.',
  ];
  return partes.filter(Boolean).join(' ');
}

/** Quita enlaces, teléfonos y recorta en la última frase completa que quepa en 750. */
function descripcionSegura(t: string): string {
  let s = limpiarTexto(t)
    .replace(/https?:\/\/\S+|www\.\S+/gi, '')
    .replace(/(?:\+?52[\s.-]*)?(?:\(?\d{2,3}\)?[\s.-]*)\d{3,4}[\s.-]*\d{4}/g, '')
    .replace(/\s+([.,;])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  if (s.length <= 750) return s;
  const corte = s.slice(0, 750);
  const punto = corte.lastIndexOf('. ');
  s = punto > 300 ? corte.slice(0, punto + 1) : truncar(s, 750);
  return s;
}

function consejoFotosDe(base: DatosBase): string {
  switch (base.arquetipo) {
    case 'comida':
      return 'Sube al menos 5 fotos reales con buena luz: tus productos terminados, tu local o cocina, y una de ti o de tu equipo.';
    case 'servicio':
      return 'Sube al menos 5 fotos reales: tu taller o lugar de trabajo, trabajos terminados y una de ti trabajando.';
    case 'belleza':
    case 'salud':
      return 'Sube al menos 5 fotos reales: la entrada, el lugar donde atiendes, tu equipo y resultados (solo con permiso de tus clientes).';
    case 'empresas':
      return 'Sube al menos 5 fotos reales: la fachada, tu área de trabajo, tu equipo y trabajos terminados (sin logos de clientes que no te hayan dado permiso).';
    default:
      return 'Sube al menos 5 fotos reales con buena luz: la entrada o fachada, lo que vendes y una de ti o de tu equipo.';
  }
}

export const construirFichaGoogle: Constructora = async (ctx) => {
  await ctx.avance('Armando tu ficha de Google…', 0.2);

  const base = datosBase(ctx);
  // `ctx.lecturas.google` ya viene solo si la ficha es suya (ver `conFichaPropia`).
  const g = ctx.lecturas.google;
  const parecida = fichaSinConfirmar(ctx);
  const tieneFicha = Boolean(g || enlacesMapsDelDueno(ctx).length > 0 || ctx.activos.some((a) => a.tipo === 'google_maps' && a.confirmado === 'si'));
  const fichaEnGris = ctx.camaras.some((c) => c.clave === 'visibilidad.ficha' && c.semaforo === 'gris');
  // Sin nombre (H-26) no hay nada que copiar en "Nombre": Google pide el nombre real y no se inventa.
  // Manda el nombre que dio el dueño; si su ficha dice otro ("Dulce Lupita Pastelería"), se le dice cuál dejar.
  const nombreDueno = base.tieneNombre ? base.nombre : null;
  const nombreFicha = g?.nombre?.trim() || null;
  const nombresDistintos = Boolean(nombreDueno && nombreFicha && normalizar(nombreDueno) !== normalizar(nombreFicha));
  const nombre = nombreDueno ?? nombreFicha;
  const { categoria, deSuFicha } = categoriaGoogleSugerida(ctx, base);
  const servicios = base.productos.length > 0 ? base.productos.slice(0, 10) : [base.ofertaTitulo];

  const direccionConfirmada = ctx.negocio.perfil.direccion?.trim() || g?.direccion?.trim() || null;
  const horarioConfirmado = ctx.negocio.perfil.horario?.trim() || (g?.horario && g.horario.length > 0 ? g.horario.join(' · ') : null);
  const telDueno = telefonoDelDueno(ctx);
  const leidos = telefonosLeidos(ctx);
  const distintosLeidos = [...new Map(leidos.map((t) => [t.diez, t])).values()];
  const destino = urlPrincipalNegocio(ctx);

  const sistema = `Eres la hormiguita de Visibilidad de DeskANT. Redacta la DESCRIPCIÓN de la ficha de Google de ${nombre ? `"${nombre}"` : `un negocio de ${base.oferta} que todavía no tiene nombre (no inventes uno ni uses "${base.nombre}" como su nombre)`} para que el dueño la copie y la pegue tal cual.

Cómo:
- Español de México, natural, en primera persona del plural ("hacemos", "te atendemos"). 400 a 700 caracteres, nunca más de 750.
- Primero qué hace el negocio y dónde (si la ciudad está confirmada); luego lo que lo distingue SOLO si sale de los datos; cierra invitando a escribir.
- Usa las palabras con las que la gente lo buscaría en Google (su giro y su ciudad), sin repetirlas de más.
- Prohibido: enlaces, teléfonos, precios, promociones, "el mejor", "número 1", mayúsculas sostenidas, emojis, años de experiencia o servicios que no estén en los datos.
- Categorías secundarias: 0 a 2, solo si estás seguro de que existen en Google y aplican.

${REGLAS_COMUNES_F}`;

  const entrada = construirResumenDatos(
    ctx,
    `=== TU ENCARGO ===
Qué hace, en corto: ${base.ofertaTitulo}${base.enCiudad}.
Categoría principal que ya decidí: ${categoria}.
${tieneFicha ? 'Ya tiene ficha en Google: la descripción es para actualizarla.' : 'No tiene una ficha de Google confirmada como suya: la descripción es para crearla.'}`,
  );

  const respaldo = (): DatoFicha => ({ descripcion: descripcionPorCodigo(ctx, base), categoriasSecundarias: [] });
  const ia = await generarConRespaldo(ctx, {
    rol: 'constructora',
    sistema,
    entrada,
    esquema: EsquemaFichaGoogle,
    esfuerzo: 'low',
    maxTokens: 4000,
    etiqueta: 'construir:ficha_google',
    reservaMs: 20_000,
    maxMs: 90_000,
    respaldo,
  });

  let descripcion = descripcionSegura(ia.dato.descripcion ?? '');
  if (descripcion.length < 80) descripcion = descripcionSegura(respaldo().descripcion);
  const categoriasSecundarias = (Array.isArray(ia.dato.categoriasSecundarias) ? ia.dato.categoriasSecundarias : [])
    .map((c) => limpiarTexto(c).replace(/\.$/, ''))
    .filter((c) => c.length >= 3 && c.length <= 60 && c.toLowerCase() !== categoria.toLowerCase())
    .slice(0, 2);

  await ctx.avance('Preparando campos para copiar…', 0.7);

  const faltantes: string[] = [];
  const avisos: BloqueVista[] = [];
  if (!nombre) faltantes.push('el nombre de tu negocio');
  const campos: { etiqueta: string; valor: string; copiable?: boolean }[] = [
    nombre
      ? { etiqueta: nombresDistintos ? 'Nombre del negocio (el que nos diste)' : 'Nombre del negocio (tal cual, sin agregar palabras)', valor: nombre, copiable: true }
      : {
          etiqueta: 'Nombre del negocio',
          valor: 'Pendiente: tu negocio todavía no tiene nombre. En Google va el nombre real, tal cual lo verá tu cliente en tu letrero o tus redes; en cuanto lo elijas, lo dejo listo.',
          copiable: false,
        },
    {
      etiqueta: deSuFicha ? 'Categoría principal (la que ya tienes)' : 'Categoría principal (escríbela y elige la que Google te sugiera más parecida)',
      valor: categoria,
      copiable: true,
    },
  ];
  if (categoriasSecundarias.length > 0) campos.push({ etiqueta: 'Categorías adicionales', valor: categoriasSecundarias.join(', '), copiable: true });
  campos.push(
    { etiqueta: `Descripción (${descripcion.length} de 750 caracteres)`, valor: descripcion, copiable: true },
    { etiqueta: base.productos.length > 0 ? 'Productos o servicios (los que nos confirmaste)' : 'Servicio (lo que nos dijiste que haces)', valor: servicios.join('\n'), copiable: true },
  );

  // Dirección
  if (direccionConfirmada) {
    campos.push({ etiqueta: 'Dirección', valor: direccionConfirmada, copiable: true });
  } else {
    faltantes.push('tu dirección');
    campos.push({
      etiqueta: 'Dirección',
      valor: base.ciudad
        ? `Pendiente: solo sé que estás en ${base.ciudad}. Si recibes clientes, pon tu dirección exacta. Si tú vas con ellos, en Google elige "zona de servicio" y escribe ${base.ciudad}.`
        : 'Pendiente: dime tu dirección o la zona donde atiendes y la dejo lista.',
      copiable: false,
    });
  }

  // Teléfono (punto 11 del dueño): varios números no es un error. Uno que nos dijo que ya no es suyo no se pone.
  const sobreTelefonos = respuestaTelefonos(ctx.hilo, ctx.negocio.perfil);
  const numeroViejo = sobreTelefonos?.tipo === 'viejo' ? sobreTelefonos.numero : null;
  const otrosTelefonos = telDueno ? distintosLeidos.filter((t) => t.diez !== telDueno.diez && t.diez !== numeroViejo) : [];
  if (numeroViejo && leidos.some((t) => t.diez === numeroViejo)) {
    const viejo = leidos.find((t) => t.diez === numeroViejo)!;
    avisos.push({ tipo: 'aviso', tono: 'riesgo', texto: `Nos dijiste que el ${viejo.mostrar} ya no es tuyo: si sale en tu ficha, bórralo para que nadie marque a un número que no contesta.` });
  }
  if (telDueno) {
    const esWhats = (ctx.negocio.whatsapp ?? '').replace(/\D/g, '').slice(-10) === telDueno.diez;
    campos.push({
      etiqueta: otrosTelefonos.length > 0 ? `Teléfono principal (${esWhats ? 'tu WhatsApp, ' : ''}el que nos diste)` : esWhats ? 'Teléfono (es tu WhatsApp)' : 'Teléfono',
      valor: telDueno.mostrar,
      copiable: true,
    });
    if (otrosTelefonos.length > 0) {
      // No damos por hecho que el otro número está mal: puede ser el de llamadas o el de una sucursal. Va como adicional.
      campos.push({
        etiqueta: `Teléfono adicional (el que aparece en ${unirListaEs(otrosTelefonos.map((t) => t.fuente))})`,
        valor: otrosTelefonos.map((t) => t.mostrar).join('\n'),
        copiable: true,
      });
      // Menos texto: el campo ya dice dónde salió el adicional, y "¿Los dos son tuyos?" lo pregunta la revisión.
    }
  } else if (distintosLeidos.filter((t) => t.diez !== numeroViejo).length === 1) {
    const t = distintosLeidos.filter((x) => x.diez !== numeroViejo)[0];
    campos.push({ etiqueta: `Teléfono (el que aparece en ${t.fuente})`, valor: t.mostrar, copiable: true });
  } else if (distintosLeidos.filter((t) => t.diez !== numeroViejo).length > 1) {
    // Varios números en sus lugares confirmados: el primero como principal y los demás como adicionales.
    const [principal, ...otros] = distintosLeidos.filter((t) => t.diez !== numeroViejo);
    campos.push({ etiqueta: `Teléfono principal (el que aparece en ${principal.fuente})`, valor: principal.mostrar, copiable: true });
    campos.push({ etiqueta: `Teléfono adicional (el que aparece en ${unirListaEs(otros.map((t) => t.fuente))})`, valor: otros.map((t) => t.mostrar).join('\n'), copiable: true });
  } else {
    faltantes.push('tu teléfono');
    campos.push({ etiqueta: 'Teléfono', valor: 'Pendiente: confírmame tu número y lo dejo listo. No pongo uno que no me hayas dado.', copiable: false });
  }

  // Horario
  if (horarioConfirmado) {
    campos.push({ etiqueta: 'Horario', valor: horarioConfirmado, copiable: true });
  } else {
    faltantes.push('tu horario');
    campos.push({ etiqueta: 'Horario', valor: 'Pendiente: dime qué días y a qué horas atiendes. No lo invento.', copiable: false });
  }

  // En "Sitio web" va una página de verdad (no el enlace de WhatsApp).
  campos.push(
    destino && destino.origen !== 'whatsapp'
      ? { etiqueta: 'Sitio web', valor: destino.url, copiable: true }
      : { etiqueta: 'Sitio web', valor: 'Cuando tengas tu página, pega aquí su enlace (lo puedes dejar vacío por ahora).', copiable: false },
  );

  const consejoFotos = consejoFotosDe(base);
  // El paso de pegar nombra lo que de verdad cambia (nombre y teléfono incluidos cuando aplican).
  const aPegar = [
    nombre ? 'nombre' : null,
    'categoría',
    'descripción',
    'servicios',
    direccionConfirmada ? 'dirección' : null,
    telDueno || distintosLeidos.length >= 1 ? (otrosTelefonos.length > 0 || distintosLeidos.length > 1 ? 'teléfonos' : 'teléfono') : null,
    horarioConfirmado ? 'horario' : null,
    destino && destino.origen !== 'whatsapp' ? 'sitio web' : null,
  ].filter((x): x is string => Boolean(x));
  const pasoPegar = `${aPegar[0].charAt(0).toUpperCase()}${unirListaEs(aPegar).slice(1)}, tal cual están arriba.${nombresDistintos ? ' En el nombre, deja el de tu letrero.' : ''}`;
  const pasoCrear = parecida
    ? 'Entra con tu correo de Gmail y escribe el nombre exacto de tu negocio. Si Google te sugiere una ficha que no es la tuya, elige «Agregar tu negocio» y crea la tuya.'
    : 'Entra con tu correo de Gmail y escribe el nombre exacto de tu negocio.';
  const pasos = tieneFicha
    ? [
        { titulo: 'Abre tu perfil de negocio en Google', detalle: 'Entra con el correo de Gmail con el que administras tu ficha.', enlace: { texto: 'Ir a Google Business', url: 'https://business.google.com/' } },
        { titulo: 'Toca "Editar perfil" y pega cada campo', detalle: pasoPegar },
        { titulo: 'Completa lo pendiente y sube tus fotos', detalle: consejoFotos },
      ]
    : [
        { titulo: 'Crea gratis tu perfil de negocio en Google', detalle: pasoCrear, enlace: { texto: 'Crear mi ficha en Google', url: 'https://business.google.com/' } },
        { titulo: 'Pega los campos de arriba', detalle: pasoPegar },
        { titulo: 'Verifica tu ficha cuando Google te lo pida', detalle: 'Google suele pedir un video corto de tu negocio o un código a tu teléfono. Eso solo lo puedes hacer tú y toma unos minutos.' },
        { titulo: 'Sube tus fotos reales', detalle: consejoFotos },
      ];

  const lineasTxt = [
    `FICHA DE GOOGLE ${tieneFicha ? 'LISTA PARA COPIAR' : 'LISTA PARA CREAR'}${nombre ? ` — ${nombre.toUpperCase()}` : ''}`,
    '='.repeat(58),
    '',
    ...campos.map((c) => `${c.etiqueta}:\n${c.valor}\n`),
    'PASOS:',
    ...pasos.map((p, i) => `${i + 1}. ${p.titulo}${p.detalle ? ` — ${p.detalle}` : ''}${'enlace' in p && p.enlace ? ` (${p.enlace.url})` : ''}`),
    '',
  ].join('\n');

  // Lo visual primero: así se verá su ficha con lo que sí es suyo (estrellas y reseñas reales, si se leyeron).
  const CORTO: Record<string, string> = { 'tu dirección': 'Dirección', 'tu teléfono': 'Teléfono', 'tu horario': 'Horario', 'el nombre de tu negocio': 'Nombre' };
  const faltaEnTarjeta = [...faltantes.map((f) => CORTO[f] ?? f), ...(g?.fotos != null && g.fotos < 10 ? ['Fotos'] : [])];
  const [archivo, miniatura, tarjeta] = await Promise.all([
    guardarArchivoTexto(ctx, 'ficha-google.txt', lineasTxt),
    crearMiniaturaMarca(ctx, 'miniatura-ficha-google.png', 'Google Maps', 'Tu ficha lista'),
    dibujarFicha(ctx, {
      nombre: nombre ?? base.nombre,
      categoria,
      donde: direccionConfirmada ? direccionConfirmada.replace(/,?\s*(M[ée]xico)\.?\s*$/i, '').split(',').map((x) => x.trim()).filter(Boolean).slice(-2).join(', ') : base.ciudad,
      estrellas: g?.calificacion ?? null,
      resenas: g?.totalResenas ?? null,
      telefono: Boolean(telDueno || distintosLeidos.some((t) => t.diez !== numeroViejo)),
      sitioWeb: Boolean(destino && destino.origen !== 'whatsapp'),
      horario: horarioConfirmado,
      descripcion,
      falta: faltaEnTarjeta,
      existe: tieneFicha,
    }),
  ]);

  const vista: BloqueVista[] = [];
  if (ia.fallo) vista.push({ tipo: 'aviso', tono: 'info', texto: AVISO_RESPALDO });
  if (tarjeta) vista.push({ tipo: 'imagen', titulo: tieneFicha ? 'Así se verá tu ficha completa' : 'Así se verá tu ficha nueva', url: tarjeta.url, alt: `Tu ficha de Google: ${nombre ?? base.nombre}, ${categoria}.`, fondo: 'claro' });
  // Punto 22: primero cómo se ve hoy, en bloques (estrellas, reseñas y lugar en las búsquedas, con fecha y fuente).
  vista.push(...comoTeVeGoogleHoy(ctx, { para: 'ficha' }));
  if (parecida) {
    vista.push({
      tipo: 'aviso',
      tono: 'info',
      texto: `En Google Maps encontré una ficha con un nombre parecido (${describirFichaParecida(parecida)}), pero no coincide con tus datos, así que no la tomé como tuya ni usé su dirección, teléfono, horario ni reseñas. Te dejé la tuya lista para crear con lo que sí es tuyo. Si esa ficha sí es tuya, pégame su enlace aquí y la ajusto.`,
    });
  } else if (fichaEnGris) {
    vista.push({
      tipo: 'aviso',
      tono: 'info',
      texto: tieneFicha
        ? 'No pude leer tu ficha de Google, así que la armé con lo que me contaste. Si me mandas una captura de tu ficha, la comparo.'
        : 'No pude revisar Google Maps, así que la armé con lo que me contaste. Si ya tienes ficha, pégame su enlace o mándame una captura y la comparo.',
    });
  }
  const sinReclamar = Boolean((g as (typeof g & { sinReclamar?: boolean }) | undefined)?.sinReclamar);
  if (sinReclamar) {
    vista.push({
      tipo: 'aviso',
      tono: 'riesgo',
      texto: 'Tu ficha de Google aparece sin reclamar. Entra primero a Google Business con tu correo de Gmail y reclámala como tuya, para que nadie más cambie tus datos.',
    });
  }
  if (nombresDistintos && nombreFicha && nombreDueno) {
    avisos.unshift({
      tipo: 'aviso',
      tono: 'info',
      texto: `En tu ficha hoy aparece «${nombreFicha}» y tú nos dijiste «${nombreDueno}». Google pide el nombre tal cual lo ve tu cliente en tu letrero o tus redes, sin palabras de más: si tu letrero dice «${nombreFicha}», déjalo así; si no, cámbialo por «${nombreDueno}».`,
    });
  }
  vista.push(...avisos);
  // Lo pendiente ya se ve en la tarjeta ("Falta: Horario"); el aviso largo solo si no se pudo dibujar.
  if (faltantes.length > 0 && !tarjeta) {
    vista.push({
      tipo: 'aviso',
      tono: 'info',
      texto:
        faltantes.length === 1
          ? `Quedó pendiente ${faltantes[0]}: no lo tengo confirmado y no invento datos. En cuanto me pases ese dato, lo agrego.`
          : `Quedaron pendientes ${unirListaEs(faltantes)}: no los tengo confirmados y no invento datos. En cuanto me pases esos datos, los agrego.`,
    });
  }
  vista.push(
    { tipo: 'campos', titulo: tieneFicha ? 'Tu ficha lista para copiar' : 'Tu ficha lista para crear en Google', campos },
    { tipo: 'pasos', titulo: tieneFicha ? 'Cómo actualizarla en Google' : 'Cómo crear tu ficha en Google', pasos },
  );

  // H-46: a lo más UNA pregunta en la plática. Si la revisión ya le pidió su ficha (enlace o captura), no se le
  // pregunta nada más: lo demás espera a su respuesta (los pendientes ya se ven en la ficha).
  const preguntas: NonNullable<ResultadoConstruccion['preguntas']> = [];
  if (!yaSePidioLaFicha(ctx)) {
    if (parecida) {
      preguntas.push({
        texto: `En Google Maps vi una ficha parecida (${describirFichaParecida(parecida)}), pero no coincide con tus datos. Si es tuya, pégame su enlace y la uso; si no, crea la tuya con lo que te dejé listo.`,
        botones: [{ valor: 'despues', texto: 'No es mía / después' }],
        pide: { tipo: 'dato', texto: 'Enlace de tu ficha de Google Maps (si ya tienes una)' },
      });
    } else {
      // Los teléfonos los pregunta la revisión ("¿Los dos son tuyos?", punto 11): aquí no se vuelve a preguntar.
      const partes: string[] = [];
      if (faltantes.length > 0) {
        partes.push(`Para dejar tu ficha de Google completa, ¿me pasas ${unirListaEs(faltantes)}? Si prefieres, lo vemos después.`);
      }
      if (partes.length > 0) {
        const pide = [...faltantes];
        preguntas.push({
          texto: partes.join(' '),
          botones: [{ valor: 'despues', texto: 'Lo vemos después' }],
          pide: { tipo: 'dato', texto: `Escribe ${unirListaEs(pide)}` },
        });
      }
    }
  }

  await ctx.avance('Tu ficha de Google está lista', 1);

  return {
    titulo: tieneFicha ? 'Tu ficha de Google lista' : 'Tu ficha de Google, lista para crear',
    contenido: {
      nombreSugerido: nombre,
      categoriaPrincipal: categoria,
      categoriasSecundarias,
      descripcion,
      servicios,
      atributosSugeridos: [],
      consejoFotos,
      tieneFicha,
      fichaParecidaSinConfirmar: parecida ? describirFichaParecida(parecida) : null,
      faltantes,
      deIA: ia.deIA,
    },
    vista,
    archivos: [archivo],
    miniatura,
    salidas: { descargar: true, conectar: 'pronto' },
    preguntas: preguntas.length > 0 ? preguntas : undefined,
    inspeccion: {
      rubrica:
        'Nunca afirma que ya tiene ficha si no está confirmada como suya (en ese caso va lista para crear); nada de una ficha parecida (ni su dirección, teléfono, horario o reseñas). Nombre real sin relleno; categoría de Google correcta; descripción de 750 caracteres o menos, natural, sin enlaces, teléfonos ni promociones; servicios solo confirmados; horario, teléfono y dirección SOLO si están confirmados (si no, pendientes claros); números distintos marcados; pasos claros. Español de México de tú, sin tecnicismos.',
    },
  };
};
