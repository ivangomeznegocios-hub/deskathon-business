/**
 * Generación de QR (con `qrcode`) y miniaturas de vista previa (usando `motorPlantillas` del carril E
 * con respaldo geométrico vía `svgAPng` y respaldo silencioso a null si el motor falla).
 */
import QRCode from 'qrcode';
import { motorPlantillas } from '../../render';
import type { KitMarca } from '../../tipos';
import type { ContenidoLanding, ContenidoLigaUnica } from './esquema';
import {
  asegurarContraste,
  hexARgba,
  mezclarHex,
  parBotonContraste,
  validarColorHex,
} from './seguridad';

/** Genera un código QR en PNG (600×600) con los colores de marca y alto contraste para escaneo seguro. */
export async function generarQrPng(destino: string, colorPrimario?: string): Promise<Uint8Array> {
  const colorOscuro = asegurarContraste(validarColorHex(colorPrimario, '#1F2937'), '#FFFFFF', 7.0);
  const buffer = await QRCode.toBuffer(destino, {
    type: 'png',
    width: 600,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: colorOscuro,
      light: '#FFFFFF',
    },
  });
  return new Uint8Array(buffer);
}

function recortar(texto: string, max: number): string {
  const limpio = texto.replace(/\s+/g, ' ').trim();
  if (limpio.length <= max) return limpio;
  // Se corta en una palabra completa (nunca "con salsas d…") y sin dejar colgando "de", "y", "con"…
  const corte = limpio.slice(0, max - 1);
  const espacio = corte.lastIndexOf(' ');
  let base = (espacio > max * 0.5 ? corte.slice(0, espacio) : corte).replace(/[\s,;:.·–-]+$/, '');
  base = base.replace(/\s+(?:de|del|y|e|o|con|para|por|en|la|el|los|las|a|al|tu|su)$/i, '');
  return `${base}…`;
}

/**
 * Genera la miniatura de la landing usando `motorPlantillas.componer` (carril E) con las fuentes y
 * colores reales de `kit`. Si falla, usa un wireframe geométrico sin texto en `svgAPng` y si no, null.
 */
export async function generarMiniaturaLanding(
  contenido: ContenidoLanding,
  kit: KitMarca,
  /** Foto de la portada (del negocio o de ambiente): la miniatura la lleva. Sin foto, portada tipográfica. */
  foto?: { bytes: Uint8Array; mime: string } | null,
): Promise<{ bytes: Uint8Array; mime: 'image/png' | 'image/jpeg' } | null> {
  // 1. Intento principal: portada tipográfica real con satori + resvg del carril E
  try {
    const compuesta = await motorPlantillas.componer({
      formato: 'horizontal',
      plantilla: foto ? 'foto_franja' : 'auto',
      kit,
      etiqueta: 'Tu página web',
      titulo: recortar(contenido.heroe.titular, 54),
      texto: recortar(contenido.heroe.subtitulo, 110),
      llamada: recortar(contenido.heroe.ctaPrincipal, 28),
      ...(foto ? { foto: foto.bytes, fotoMime: foto.mime } : {}),
      salida: 'jpeg',
    });
    if (compuesta?.bytes && compuesta.bytes.byteLength > 0) {
      return { bytes: compuesta.bytes, mime: compuesta.mime };
    }
  } catch {
    // sigue al respaldo geométrico
  }

  // 2. Respaldo geométrico puro (sin <text>, 100% seguro en resvg-wasm sin fuentes del sistema)
  const par = parBotonContraste(validarColorHex(kit.colores.primario, '#1F3A5F'));
  const primario = par.fondo;
  const secundario = validarColorHex(kit.colores.secundario, '#2E4F7A');
  const acento = validarColorHex(kit.colores.acento, '#D97706');
  const fondo = validarColorHex(kit.colores.fondo, '#FFFDF9');
  const texto = asegurarContraste(validarColorHex(kit.colores.texto, '#231F20'), fondo, 4.5);
  const suave = mezclarHex(primario, fondo, 0.12);
  const borde = mezclarHex(texto, fondo, 0.14);
  const tieneWhatsapp = Boolean(contenido.contacto.whatsapp);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 384 288" width="384" height="288">
  <rect width="384" height="288" rx="14" fill="${fondo}"/>
  <rect x="0" y="0" width="384" height="36" fill="${primario}"/>
  <circle cx="18" cy="18" r="4.5" fill="${hexARgba(par.texto, 0.6)}"/>
  <circle cx="32" cy="18" r="4.5" fill="${hexARgba(par.texto, 0.6)}"/>
  <circle cx="46" cy="18" r="4.5" fill="${hexARgba(par.texto, 0.6)}"/>
  <rect x="64" y="13" width="110" height="10" rx="5" fill="${hexARgba(par.texto, 0.85)}"/>
  <rect x="20" y="52" width="344" height="104" rx="12" fill="${suave}" stroke="${borde}" stroke-width="1"/>
  <rect x="34" y="66" width="84" height="12" rx="6" fill="${acento}"/>
  <rect x="34" y="88" width="230" height="14" rx="5" fill="${texto}" opacity="0.88"/>
  <rect x="34" y="108" width="175" height="9" rx="4" fill="${texto}" opacity="0.45"/>
  <rect x="34" y="126" width="118" height="20" rx="10" fill="${primario}"/>
  <rect x="20" y="170" width="106" height="94" rx="10" fill="#FFFFFF" stroke="${borde}" stroke-width="1"/>
  <rect x="32" y="184" width="24" height="24" rx="6" fill="${primario}" opacity="0.22"/>
  <rect x="32" y="218" width="76" height="8" rx="4" fill="${texto}" opacity="0.72"/>
  <rect x="32" y="234" width="60" height="6" rx="3" fill="${texto}" opacity="0.32"/>
  <rect x="139" y="170" width="106" height="94" rx="10" fill="#FFFFFF" stroke="${borde}" stroke-width="1"/>
  <rect x="151" y="184" width="24" height="24" rx="6" fill="${secundario}" opacity="0.24"/>
  <rect x="151" y="218" width="72" height="8" rx="4" fill="${texto}" opacity="0.72"/>
  <rect x="151" y="234" width="56" height="6" rx="3" fill="${texto}" opacity="0.32"/>
  <rect x="258" y="170" width="106" height="94" rx="10" fill="#FFFFFF" stroke="${borde}" stroke-width="1"/>
  <rect x="270" y="184" width="24" height="24" rx="6" fill="${acento}" opacity="0.3"/>
  <rect x="270" y="218" width="70" height="8" rx="4" fill="${texto}" opacity="0.72"/>
  <rect x="270" y="234" width="58" height="6" rx="3" fill="${texto}" opacity="0.32"/>
  ${tieneWhatsapp ? '<circle cx="354" cy="258" r="16" fill="#128C4A"/><path d="M348 258l4 4 8-8" fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>' : ''}
</svg>`;

  try {
    const png = await motorPlantillas.svgAPng(svg, 384);
    if (png && png.byteLength > 0) {
      return { bytes: png, mime: 'image/png' };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Muestra de "Con ilustraciones" para "¿Cómo la prefieres?": la misma portada con el arte del giro, que el motor
 * vuelve a dibujar con los colores de la marca. null si no se pudo (la opción queda con la ilustración sola).
 */
export async function generarMiniaturaIlustrada(
  contenido: ContenidoLanding,
  kit: KitMarca,
  giroTexto: string,
): Promise<{ bytes: Uint8Array; mime: 'image/png' | 'image/jpeg' } | null> {
  try {
    const arte = await motorPlantillas.arteDe(giroTexto, 2);
    if (!arte) return null;
    return await generarMiniaturaLanding(contenido, kit, arte);
  } catch {
    return null;
  }
}

/**
 * Imagen para compartir la página (og:image, 1200×628 aprox.): la ven los clientes cuando el dueño
 * manda su enlace por WhatsApp o redes. Sin la etiqueta "Tu página web" (esa es para el dueño).
 * Si el motor falla, null: la página se comparte igual, solo sin imagen.
 */
export async function generarImagenCompartir(
  contenido: ContenidoLanding,
  kit: KitMarca,
  nombreNegocio: string,
  /** Solo una foto DEL NEGOCIO (una de ambiente no viaja sin su crédito). */
  fotoDelNegocio?: { bytes: Uint8Array; mime: string } | null,
): Promise<{ bytes: Uint8Array; mime: 'image/png' | 'image/jpeg' } | null> {
  try {
    const compuesta = await motorPlantillas.componer({
      formato: 'horizontal',
      plantilla: fotoDelNegocio ? 'foto_franja' : 'auto',
      kit,
      etiqueta: recortar(contenido.heroe.etiqueta || nombreNegocio, 34),
      titulo: recortar(contenido.heroe.titular, 54),
      texto: recortar(nombreNegocio, 60),
      llamada: recortar(contenido.heroe.ctaPrincipal, 28),
      ...(fotoDelNegocio ? { foto: fotoDelNegocio.bytes, fotoMime: fotoDelNegocio.mime } : {}),
      variante: 2,
      salida: 'jpeg',
    });
    if (compuesta?.bytes && compuesta.bytes.byteLength > 0) {
      return { bytes: compuesta.bytes, mime: compuesta.mime };
    }
  } catch {
    // sin imagen para compartir
  }
  return null;
}

/** Miniatura para la liga única, usando `motorPlantillas` con respaldo geométrico y luego null. */
export async function generarMiniaturaLiga(
  contenido: ContenidoLigaUnica,
  kit: KitMarca,
): Promise<{ bytes: Uint8Array; mime: 'image/png' | 'image/jpeg' } | null> {
  try {
    const compuesta = await motorPlantillas.componer({
      formato: 'cuadrado',
      plantilla: 'auto',
      kit,
      etiqueta: 'Tu liga única',
      titulo: recortar(contenido.nombre, 40),
      texto: recortar(contenido.subtitulo, 90),
      llamada: `${contenido.enlaces.length} enlaces listos`,
      salida: 'jpeg',
    });
    if (compuesta?.bytes && compuesta.bytes.byteLength > 0) {
      return { bytes: compuesta.bytes, mime: compuesta.mime };
    }
  } catch {
    // sigue al respaldo geométrico
  }

  const par = parBotonContraste(validarColorHex(kit.colores.primario, '#1F3A5F'));
  const primario = par.fondo;
  const acento = validarColorHex(kit.colores.acento, '#D97706');
  const fondo = validarColorHex(kit.colores.fondo, '#FFFDF9');
  const texto = asegurarContraste(validarColorHex(kit.colores.texto, '#231F20'), fondo, 4.5);
  const borde = mezclarHex(texto, fondo, 0.14);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 384 288" width="384" height="288">
  <rect width="384" height="288" rx="14" fill="${fondo}"/>
  <rect x="108" y="16" width="168" height="256" rx="20" fill="#FFFFFF" stroke="${borde}" stroke-width="1.5"/>
  <circle cx="192" cy="56" r="22" fill="${primario}"/>
  <rect x="148" y="88" width="88" height="10" rx="5" fill="${texto}" opacity="0.8"/>
  <rect x="128" y="114" width="128" height="28" rx="10" fill="${primario}"/>
  <rect x="128" y="152" width="128" height="26" rx="10" fill="${mezclarHex(primario, '#FFFFFF', 0.12)}" stroke="${borde}"/>
  <rect x="128" y="188" width="128" height="26" rx="10" fill="${mezclarHex(acento, '#FFFFFF', 0.14)}" stroke="${borde}"/>
  <rect x="128" y="224" width="128" height="26" rx="10" fill="${mezclarHex(primario, '#FFFFFF', 0.08)}" stroke="${borde}"/>
</svg>`;

  try {
    const png = await motorPlantillas.svgAPng(svg, 384);
    if (png && png.byteLength > 0) {
      return { bytes: png, mime: 'image/png' };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Miniatura de la solución de Dominios (para su cámara en el hormiguero y la ficha): el primer dominio sugerido en
 * grande y los otros abajo. Nunca dice "libre" con certeza.
 */
export async function generarMiniaturaDominios(
  dominios: string[],
  kit: KitMarca,
  /** false si alguno no se pudo confirmar hoy. */
  todosParecenLibres = true,
  /** Es el dominio que ya es suyo (no una idea). */
  propio = false,
): Promise<{ bytes: Uint8Array; mime: 'image/png' | 'image/jpeg' } | null> {
  const [primero, ...otros] = dominios;
  try {
    const compuesta = await motorPlantillas.componer({
      formato: 'cuadrado',
      plantilla: 'auto',
      kit,
      etiqueta: 'Tu dominio',
      titulo: primero ? recortar(primero, 32) : 'Ideas de dominio',
      texto: propio
        ? 'Ya es tuyo: cuídalo a tu nombre y renuévalo a tiempo.'
        : otros.length
          ? recortar(`Otras ideas: ${otros.length === 1 ? otros[0] : `${otros.slice(0, -1).join(', ')} y ${otros[otros.length - 1]}`}.`, 90)
          : !primero
            ? 'Toca «Hazlo de nuevo» y te propongo otras ideas.'
            : todosParecenLibres
              ? 'Parece libre en la consulta de hoy.'
              : 'Revisa que esté libre antes de registrarlo.',
      llamada: propio ? undefined : primero ? `${dominios.length} ${dominios.length === 1 ? 'idea' : 'ideas'} para registrar a tu nombre` : undefined,
      salida: 'jpeg',
    });
    if (compuesta?.bytes && compuesta.bytes.byteLength > 0) {
      return { bytes: compuesta.bytes, mime: compuesta.mime };
    }
  } catch {
    // sigue al respaldo geométrico
  }

  const par = parBotonContraste(validarColorHex(kit.colores.primario, '#1F3A5F'));
  const primario = par.fondo;
  const fondo = validarColorHex(kit.colores.fondo, '#FFFDF9');
  const texto = asegurarContraste(validarColorHex(kit.colores.texto, '#231F20'), fondo, 4.5);
  const borde = mezclarHex(texto, fondo, 0.14);
  // Ventana de navegador con la barra de direcciones y tres renglones (uno por dominio).
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 384 288" width="384" height="288">
  <rect width="384" height="288" rx="14" fill="${fondo}"/>
  <rect x="32" y="36" width="320" height="216" rx="16" fill="#FFFFFF" stroke="${borde}" stroke-width="1.5"/>
  <circle cx="54" cy="58" r="5" fill="${mezclarHex(primario, '#FFFFFF', 0.4)}"/>
  <circle cx="70" cy="58" r="5" fill="${mezclarHex(primario, '#FFFFFF', 0.6)}"/>
  <rect x="90" y="48" width="244" height="20" rx="10" fill="${mezclarHex(primario, '#FFFFFF', 0.1)}" stroke="${borde}"/>
  <rect x="104" y="55" width="120" height="6" rx="3" fill="${primario}"/>
  <rect x="56" y="100" width="272" height="34" rx="10" fill="${primario}"/>
  <rect x="56" y="146" width="272" height="30" rx="10" fill="${mezclarHex(primario, '#FFFFFF', 0.12)}" stroke="${borde}"/>
  <rect x="56" y="188" width="272" height="30" rx="10" fill="${mezclarHex(primario, '#FFFFFF', 0.08)}" stroke="${borde}"/>
</svg>`;
  try {
    const png = await motorPlantillas.svgAPng(svg, 384);
    return png && png.byteLength > 0 ? { bytes: png, mime: 'image/png' } : null;
  } catch {
    return null;
  }
}
