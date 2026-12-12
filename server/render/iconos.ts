/**
 * Íconos de giro dibujados a mano en una retícula de 120×120 (carril E).
 * Se usan en los símbolos de logo, en el arte ilustrado y como detalle en plantillas.
 *
 * Cada ícono tiene:
 *  - `dibujo`: figuras con los colores {A} (principal) y {B} (detalle);
 *  - `cortes`: figuras que se RECORTAN del dibujo (líneas, ventanas, huecos), con transparencia real.
 * Así el mismo ícono funciona a color, en un solo color (blanco sobre oscuro) y en chico.
 */

export interface DefIcono {
  dibujo: string;
  cortes?: string;
  /** Cómo se llama en pantalla. */
  nombre: string;
}

function engrane(cx: number, cy: number, rExt: number, rInt: number, dientes: number): string {
  const paso = (Math.PI * 2) / dientes;
  const baseMedia = paso * 0.3;
  const puntaMedia = paso * 0.2;
  const p = (r: number, a: number) => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
  let d = '';
  for (let i = 0; i < dientes; i++) {
    const a = i * paso - Math.PI / 2;
    const ini = a - baseMedia;
    d += i === 0 ? `M${p(rInt, ini)}` : ` A${rInt} ${rInt} 0 0 1 ${p(rInt, ini)}`;
    d += ` L${p(rExt, a - puntaMedia)} L${p(rExt, a + puntaMedia)} L${p(rInt, a + baseMedia)}`;
  }
  d += ` A${rInt} ${rInt} 0 0 1 ${p(rInt, -Math.PI / 2 - baseMedia)} Z`;
  return d;
}

function estrella(cx: number, cy: number, rExt: number, rInt: number, puntas: number, giro = -Math.PI / 2): string {
  const pts: string[] = [];
  for (let i = 0; i < puntas * 2; i++) {
    const r = i % 2 === 0 ? rExt : rInt;
    const a = giro + (i * Math.PI) / puntas;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`);
  }
  return `M${pts.join(' L')} Z`;
}

function destello(cx: number, cy: number, r: number): string {
  const k = r * 0.16;
  return `M${cx} ${cy - r} C${cx + k} ${cy - k} ${cx + k} ${cy - k} ${cx + r} ${cy} C${cx + k} ${cy + k} ${cx + k} ${cy + k} ${cx} ${cy + r} C${cx - k} ${cy + k} ${cx - k} ${cy + k} ${cx - r} ${cy} C${cx - k} ${cy - k} ${cx - k} ${cy - k} ${cx} ${cy - r} Z`;
}

const vapor = (xs: number[], y0: number, y1: number, ancho = 5) =>
  xs
    .map((x) => {
      const h = (y0 - y1) / 2;
      return `<path d="M${x} ${y0} q-7 ${-h / 2} 0 ${-h} t0 ${-h}" fill="none" stroke="{B}" stroke-width="${ancho}" stroke-linecap="round"/>`;
    })
    .join('');

export const ICONOS = {
  /* ───────────── Pastelería y panadería ───────────── */
  pastel_pisos: {
    nombre: 'pastel de pisos',
    dibujo: `
      <rect x="20" y="72" width="80" height="28" rx="7" fill="{A}"/>
      <rect x="31" y="48" width="58" height="26" rx="7" fill="{A}"/>
      <rect x="42" y="27" width="36" height="23" rx="7" fill="{A}"/>
      <rect x="10" y="102" width="100" height="7" rx="3.5" fill="{A}"/>
      <path d="M50 109 L70 109 L66 116 L54 116 Z" fill="{A}"/>
      <circle cx="60" cy="16" r="7" fill="{B}"/>`,
    cortes: `
      <path d="M20 81 Q26.7 88 33.3 81 T46.7 81 T60 81 T73.3 81 T86.7 81 T100 81" fill="none" stroke="#000" stroke-width="3.6"/>
      <path d="M31 57 Q38.25 63.5 45.5 57 T60 57 T74.5 57 T89 57" fill="none" stroke="#000" stroke-width="3.6"/>
      <path d="M42 35.5 Q48 41 54 35.5 T66 35.5 T78 35.5" fill="none" stroke="#000" stroke-width="3.4"/>
      <rect x="10" y="98.5" width="100" height="3.5" fill="#000"/>`,
  },
  cupcake: {
    nombre: 'cupcake',
    dibujo: `
      <path d="M30 66 L90 66 L81 110 L39 110 Z" fill="{A}"/>
      <circle cx="60" cy="38" r="20" fill="{B}"/>
      <circle cx="41" cy="52" r="15" fill="{B}"/>
      <circle cx="79" cy="52" r="15" fill="{B}"/>
      <rect x="27" y="50" width="66" height="16" rx="8" fill="{B}"/>
      <circle cx="60" cy="14" r="6.5" fill="{A}"/>`,
    cortes: `
      <rect x="20" y="64" width="80" height="4.5" fill="#000"/>
      <path d="M47 74 L50 104 M60 74 L60 104 M73 74 L70 104" stroke="#000" stroke-width="3.6" stroke-linecap="round"/>`,
  },
  rebanada: {
    nombre: 'rebanada de pastel',
    dibujo: `
      <path d="M12 74 L104 40 L108 44 L108 104 L12 104 Z" fill="{A}" stroke="{A}" stroke-width="5" stroke-linejoin="round"/>
      <path d="M9 70 L104 34 C108 33 110 36 110 40 L110 52 L12 86 Z" fill="{B}" stroke="{B}" stroke-width="4" stroke-linejoin="round"/>
      <circle cx="92" cy="24" r="10" fill="{B}"/>
      <path d="M94 14 C96 8 102 5 108 6" fill="none" stroke="{A}" stroke-width="4" stroke-linecap="round"/>`,
    cortes: `
      <path d="M12 87 L110 53" stroke="#000" stroke-width="4"/>
      <path d="M12 96 L110 96" stroke="#000" stroke-width="4"/>
      <path d="M40 78 L110 78" stroke="#000" stroke-width="4"/>
      <circle cx="92" cy="24" r="13" fill="none" stroke="#000" stroke-width="3"/>`,
  },
  batidor: {
    nombre: 'batidor',
    dibujo: `
      <path d="M60 76 C30 62 32 12 60 8 C88 12 90 62 60 76 Z" fill="none" stroke="{A}" stroke-width="6" stroke-linejoin="round"/>
      <path d="M60 76 C46 62 47 16 60 8 C73 16 74 62 60 76 Z" fill="none" stroke="{A}" stroke-width="5" stroke-linejoin="round"/>
      <rect x="52" y="74" width="16" height="40" rx="8" fill="{B}"/>`,
    cortes: `<circle cx="60" cy="104" r="3.5" fill="#000"/>`,
  },
  concha: {
    nombre: 'concha',
    dibujo: `
      <path d="M12 78 C12 44 34 26 60 26 C86 26 108 44 108 78 Z" fill="{B}"/>
      <path d="M10 76 L110 76 C110 92 98 100 86 100 L34 100 C22 100 10 92 10 76 Z" fill="{A}"/>`,
    cortes: `
      <path d="M60 30 L60 74 M38 36 Q46 54 46 74 M82 36 Q74 54 74 74 M22 52 Q32 62 30 74 M98 52 Q88 62 90 74" fill="none" stroke="#000" stroke-width="3.6" stroke-linecap="round"/>
      <path d="M26 50 Q60 40 94 50" fill="none" stroke="#000" stroke-width="3.2"/>
      <rect x="8" y="74" width="104" height="4" fill="#000"/>`,
  },

  /* ───────────── Café y comida ───────────── */
  taza: {
    nombre: 'taza de café',
    dibujo: `
      <path d="M20 50 L88 50 L83 92 C82 100 76 104 68 104 L40 104 C32 104 26 100 25 92 Z" fill="{A}"/>
      <path d="M86 58 C104 56 106 84 84 86" fill="none" stroke="{A}" stroke-width="8" stroke-linecap="round"/>
      <rect x="8" y="106" width="96" height="7" rx="3.5" fill="{A}"/>
      ${vapor([40, 54, 68], 42, 12)}`,
    cortes: `<rect x="20" y="62" width="70" height="4" fill="#000"/>`,
  },
  grano_cafe: {
    nombre: 'grano de café',
    dibujo: `<ellipse cx="60" cy="60" rx="34" ry="46" transform="rotate(35 60 60)" fill="{A}"/>`,
    cortes: `<path d="M86 24 C62 40 70 64 52 78 C44 84 36 92 34 96" fill="none" stroke="#000" stroke-width="7" stroke-linecap="round"/>`,
  },
  vaso_cafe: {
    nombre: 'café para llevar',
    dibujo: `
      <rect x="38" y="10" width="44" height="10" rx="4" fill="{A}"/>
      <rect x="28" y="20" width="64" height="14" rx="5" fill="{A}"/>
      <path d="M33 36 L87 36 L79 112 L41 112 Z" fill="{A}"/>
      <path d="M36 58 L84 58 L81 86 L39 86 Z" fill="{B}"/>`,
    cortes: `
      <rect x="24" y="33" width="72" height="4" fill="#000"/>
      <circle cx="60" cy="72" r="6" fill="#000"/>`,
  },
  campana: {
    nombre: 'platillo servido',
    dibujo: `
      <path d="M16 84 C16 56 36 38 60 38 C84 38 104 56 104 84 Z" fill="{A}"/>
      <circle cx="60" cy="30" r="8" fill="{A}"/>
      <rect x="6" y="88" width="108" height="9" rx="4.5" fill="{A}"/>
      <path d="M30 104 L90 104" stroke="{B}" stroke-width="6" stroke-linecap="round"/>`,
    cortes: `<path d="M32 74 C34 60 44 52 54 50" fill="none" stroke="#000" stroke-width="5" stroke-linecap="round"/>`,
  },
  tazon: {
    nombre: 'tazón humeante',
    dibujo: `
      <rect x="10" y="54" width="100" height="9" rx="4.5" fill="{A}"/>
      <path d="M16 60 L104 60 C104 86 86 104 60 104 C34 104 16 86 16 60 Z" fill="{A}"/>
      <rect x="42" y="104" width="36" height="8" rx="3" fill="{A}"/>
      ${vapor([42, 60, 78], 46, 12)}`,
    cortes: `<rect x="10" y="62" width="100" height="4" fill="#000"/>`,
  },
  gorro_chef: {
    nombre: 'gorro de chef',
    dibujo: `
      <circle cx="38" cy="50" r="20" fill="{A}"/>
      <circle cx="60" cy="36" r="25" fill="{A}"/>
      <circle cx="82" cy="50" r="20" fill="{A}"/>
      <rect x="32" y="50" width="56" height="34" fill="{A}"/>
      <rect x="32" y="88" width="56" height="20" rx="4" fill="{B}"/>`,
    cortes: `<path d="M48 64 L48 82 M60 60 L60 82 M72 64 L72 82" stroke="#000" stroke-width="3.6" stroke-linecap="round"/>`,
  },
  taco: {
    nombre: 'taco',
    dibujo: `
      <path d="M8 92 A52 52 0 0 1 112 92 Z" fill="{A}"/>
      <circle cx="30" cy="52" r="10" fill="{B}"/>
      <circle cx="46" cy="42" r="10" fill="{B}"/>
      <circle cx="62" cy="38" r="10" fill="{B}"/>
      <circle cx="78" cy="42" r="10" fill="{B}"/>
      <circle cx="92" cy="52" r="10" fill="{B}"/>`,
    cortes: `
      <path d="M22 92 A38 38 0 0 1 98 92" fill="none" stroke="#000" stroke-width="4"/>
      <circle cx="42" cy="76" r="3" fill="#000"/><circle cx="60" cy="70" r="3" fill="#000"/><circle cx="78" cy="76" r="3" fill="#000"/>`,
  },

  /* ───────────── Belleza ───────────── */
  tijeras: {
    nombre: 'tijeras',
    dibujo: `
      <path d="M50 76 L92 12 C96 10 100 14 98 18 L62 84 Z" fill="{A}"/>
      <path d="M70 76 L28 12 C24 10 20 14 22 18 L58 84 Z" fill="{A}"/>
      <circle cx="40" cy="94" r="15" fill="none" stroke="{A}" stroke-width="8"/>
      <circle cx="80" cy="94" r="15" fill="none" stroke="{A}" stroke-width="8"/>
      <circle cx="60" cy="62" r="5" fill="{B}"/>`,
    cortes: `<circle cx="60" cy="62" r="8.5" fill="none" stroke="#000" stroke-width="3"/>`,
  },
  peine: {
    nombre: 'peine',
    dibujo: `
      <rect x="10" y="34" width="100" height="20" rx="8" fill="{A}"/>
      ${Array.from({ length: 11 }, (_, i) => `<rect x="${15 + i * 8.6}" y="50" width="4.6" height="${i % 2 === 0 ? 38 : 32}" rx="2.3" fill="{A}"/>`).join('')}
      <rect x="28" y="40" width="64" height="6" rx="3" fill="{B}"/>`,
  },
  espejo: {
    nombre: 'espejo de mano',
    dibujo: `
      <circle cx="60" cy="46" r="36" fill="{A}"/>
      <circle cx="60" cy="46" r="26" fill="{B}"/>
      <rect x="52" y="78" width="16" height="36" rx="8" fill="{A}"/>`,
    cortes: `
      <circle cx="60" cy="46" r="27.5" fill="none" stroke="#000" stroke-width="3"/>
      <path d="M44 40 C46 32 52 27 60 26" fill="none" stroke="#000" stroke-width="4" stroke-linecap="round"/>`,
  },
  frasco: {
    nombre: 'frasco de cuidado',
    dibujo: `
      <rect x="32" y="50" width="56" height="62" rx="14" fill="{A}"/>
      <rect x="48" y="36" width="24" height="16" fill="{A}"/>
      <rect x="42" y="18" width="36" height="16" rx="4" fill="{B}"/>
      <rect x="76" y="22" width="22" height="7" rx="3.5" fill="{B}"/>`,
    cortes: `
      <rect x="32" y="49" width="56" height="3.5" fill="#000"/>
      <rect x="42" y="68" width="36" height="26" rx="5" fill="none" stroke="#000" stroke-width="3.5"/>`,
  },

  /* ───────────── Ropa y textil ───────────── */
  playera: {
    nombre: 'playera',
    dibujo: `
      <path d="M42 14 L20 22 L6 48 L24 58 L32 48 L32 108 L88 108 L88 48 L96 58 L114 48 L100 22 L78 14 C74 24 68 30 60 30 C52 30 46 24 42 14 Z" fill="{A}" stroke="{A}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M46 70 L74 70" stroke="{B}" stroke-width="7" stroke-linecap="round"/>`,
    cortes: `
      <path d="M43 16 C47 28 53 34 60 34 C67 34 73 28 77 16" fill="none" stroke="#000" stroke-width="3.6"/>
      <path d="M24 56 L33 44 M96 56 L87 44" stroke="#000" stroke-width="3.4" stroke-linecap="round"/>`,
  },
  gancho: {
    nombre: 'gancho de ropa',
    dibujo: `
      <path d="M60 44 L60 36 C60 30 64 27 68 25 C73 23 76 19 76 14 C76 8 71 4 65 4 C60 4 56 8 56 13" fill="none" stroke="{A}" stroke-width="6" stroke-linecap="round"/>
      <path d="M60 44 L106 82 C110 86 108 92 102 92 L18 92 C12 92 10 86 14 82 Z" fill="none" stroke="{A}" stroke-width="8" stroke-linejoin="round"/>
      <rect x="30" y="100" width="60" height="8" rx="4" fill="{B}"/>`,
  },
  carrete: {
    nombre: 'carrete de hilo',
    dibujo: `
      <rect x="22" y="14" width="62" height="14" rx="5" fill="{A}"/>
      <rect x="22" y="92" width="62" height="14" rx="5" fill="{A}"/>
      <rect x="30" y="28" width="46" height="64" fill="{B}"/>
      <path d="M100 18 L100 106" stroke="{A}" stroke-width="5" stroke-linecap="round"/>
      <path d="M76 66 C90 64 98 50 100 30" fill="none" stroke="{B}" stroke-width="3.5" stroke-linecap="round"/>`,
    cortes: `
      ${[38, 47, 56, 65, 74, 83].map((y) => `<path d="M30 ${y} L76 ${y - 6}" stroke="#000" stroke-width="2.6"/>`).join('')}
      <rect x="98.6" y="22" width="2.8" height="9" rx="1.4" fill="#000"/>`,
  },
  maquina_coser: {
    nombre: 'máquina de coser',
    dibujo: `
      <path d="M14 30 C14 22 20 16 28 16 L92 16 C100 16 106 22 106 30 L106 92 L84 92 L84 40 L36 40 L36 52 L14 52 Z" fill="{A}"/>
      <rect x="6" y="92" width="108" height="14" rx="5" fill="{A}"/>
      <rect x="20" y="52" width="8" height="20" fill="{A}"/>
      <circle cx="96" cy="28" r="6" fill="{B}"/>`,
    cortes: `<path d="M24 72 L24 84" stroke="#000" stroke-width="2.6"/><rect x="50" y="24" width="28" height="6" rx="3" fill="#000"/>`,
  },

  /* ───────────── Oficina y servicios ───────────── */
  maletin: {
    nombre: 'maletín',
    dibujo: `
      <path d="M44 38 L44 28 C44 22 48 18 54 18 L66 18 C72 18 76 22 76 28 L76 38" fill="none" stroke="{A}" stroke-width="8"/>
      <rect x="12" y="36" width="96" height="70" rx="12" fill="{A}"/>
      <rect x="50" y="56" width="20" height="16" rx="4" fill="{B}"/>`,
    cortes: `<rect x="12" y="62" width="38" height="4" fill="#000"/><rect x="70" y="62" width="38" height="4" fill="#000"/>`,
  },
  grafica: {
    nombre: 'gráfica que sube',
    dibujo: `
      <rect x="14" y="74" width="22" height="34" rx="4" fill="{A}"/>
      <rect x="49" y="56" width="22" height="52" rx="4" fill="{A}"/>
      <rect x="84" y="38" width="22" height="70" rx="4" fill="{A}"/>
      <path d="M14 52 L44 30 L62 40 L98 12" fill="none" stroke="{B}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M80 12 L98 12 L98 30" fill="none" stroke="{B}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`,
  },
  documento: {
    nombre: 'documento revisado',
    dibujo: `
      <path d="M22 8 L70 8 L92 30 L92 112 L22 112 Z" fill="{A}"/>
      <circle cx="88" cy="92" r="22" fill="{B}"/>`,
    cortes: `
      <path d="M70 8 L70 30 L92 30" fill="none" stroke="#000" stroke-width="4"/>
      <rect x="34" y="42" width="40" height="6" rx="3" fill="#000"/>
      <rect x="34" y="56" width="40" height="6" rx="3" fill="#000"/>
      <rect x="34" y="70" width="24" height="6" rx="3" fill="#000"/>
      <path d="M78 92 L86 100 L99 84" fill="none" stroke="#000" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="88" cy="92" r="25" fill="none" stroke="#000" stroke-width="3"/>`,
  },
  chat: {
    nombre: 'mensaje',
    dibujo: `<path d="M22 18 L98 18 C106 18 110 22 110 30 L110 74 C110 82 106 86 98 86 L56 86 L32 106 L36 86 L22 86 C14 86 10 82 10 74 L10 30 C10 22 14 18 22 18 Z" fill="{A}"/>`,
    cortes: `<circle cx="38" cy="52" r="7" fill="#000"/><circle cx="60" cy="52" r="7" fill="#000"/><circle cx="82" cy="52" r="7" fill="#000"/>`,
  },
  casa: {
    nombre: 'casa',
    dibujo: `
      <path d="M10 58 L60 16 L110 58" fill="none" stroke="{A}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M24 56 L60 26 L96 56 L96 108 L24 108 Z" fill="{A}"/>
      <rect x="80" y="20" width="12" height="22" fill="{A}"/>
      <rect x="50" y="78" width="20" height="30" rx="3" fill="{B}"/>`,
    cortes: `<rect x="34" y="66" width="14" height="14" rx="2" fill="#000"/><rect x="72" y="66" width="14" height="14" rx="2" fill="#000"/><rect x="46" y="74" width="28" height="3.5" fill="#000"/>`,
  },
  libro: {
    nombre: 'libro abierto',
    dibujo: `
      <path d="M60 30 C46 20 30 18 12 22 L12 96 C30 92 46 94 60 104 Z" fill="{A}"/>
      <path d="M60 30 C74 20 90 18 108 22 L108 96 C90 92 74 94 60 104 Z" fill="{A}"/>
      <path d="M60 104 L60 112" stroke="{B}" stroke-width="6" stroke-linecap="round"/>`,
    cortes: `
      <path d="M60 30 L60 104" stroke="#000" stroke-width="4"/>
      <path d="M22 40 C32 37 42 38 50 42 M22 54 C32 51 42 52 50 56 M22 68 C32 65 42 66 50 70" fill="none" stroke="#000" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M70 42 C78 38 88 37 98 40 M70 56 C78 52 88 51 98 54 M70 70 C78 66 88 65 98 68" fill="none" stroke="#000" stroke-width="3.4" stroke-linecap="round"/>`,
  },
  camara: {
    nombre: 'cámara',
    dibujo: `
      <rect x="38" y="22" width="34" height="16" rx="5" fill="{A}"/>
      <rect x="10" y="34" width="100" height="70" rx="14" fill="{A}"/>
      <circle cx="60" cy="70" r="25" fill="{B}"/>
      <rect x="86" y="44" width="14" height="8" rx="3" fill="{B}"/>`,
    cortes: `<circle cx="60" cy="70" r="27" fill="none" stroke="#000" stroke-width="3.5"/><circle cx="60" cy="70" r="12" fill="#000"/>`,
  },
  tienda: {
    nombre: 'tienda',
    dibujo: `
      <rect x="10" y="20" width="100" height="14" rx="4" fill="{A}"/>
      <path d="M12 36 L108 36 L108 50 C108 58 98 58 96 50 C94 58 84 58 84 50 C82 58 72 58 72 50 C70 58 60 58 60 50 C58 58 48 58 48 50 C46 58 36 58 36 50 C34 58 24 58 24 50 C22 58 12 58 12 50 Z" fill="{B}"/>
      <rect x="18" y="56" width="84" height="54" fill="{A}"/>`,
    cortes: `<rect x="48" y="72" width="24" height="38" rx="2" fill="#000"/><rect x="26" y="68" width="16" height="16" rx="2" fill="#000"/><rect x="78" y="68" width="16" height="16" rx="2" fill="#000"/>`,
  },
  bolsa: {
    nombre: 'bolsa de compra',
    dibujo: `
      <path d="M42 48 L42 34 C42 22 50 14 60 14 C70 14 78 22 78 34 L78 48" fill="none" stroke="{A}" stroke-width="7" stroke-linecap="round"/>
      <path d="M22 40 L98 40 L104 110 L16 110 Z" fill="{A}"/>
      <path d="${destello(60, 78, 16)}" fill="{B}"/>`,
    cortes: `<circle cx="42" cy="52" r="4.5" fill="#000"/><circle cx="78" cy="52" r="4.5" fill="#000"/>`,
  },
  destello: {
    nombre: 'destello',
    dibujo: `<path d="${destello(54, 62, 46)}" fill="{A}"/><path d="${destello(96, 22, 14)}" fill="{B}"/><circle cx="98" cy="98" r="6" fill="{B}"/>`,
  },
  estrella: {
    nombre: 'estrella',
    dibujo: `<path d="${estrella(60, 62, 52, 22, 5)}" fill="{A}" stroke="{A}" stroke-width="6" stroke-linejoin="round"/>`,
    cortes: `<circle cx="60" cy="64" r="8" fill="#000"/>`,
  },
  flor: {
    nombre: 'flor',
    dibujo: `
      ${[0, 72, 144, 216, 288].map((g) => `<ellipse cx="60" cy="34" rx="15" ry="24" transform="rotate(${g} 60 58)" fill="{A}"/>`).join('')}
      <circle cx="60" cy="58" r="13" fill="{B}"/>`,
    cortes: `<circle cx="60" cy="58" r="15.5" fill="none" stroke="#000" stroke-width="3"/>`,
  },
  corazon: {
    nombre: 'corazón',
    dibujo: `<path d="M60 104 C24 80 10 56 18 38 C26 20 50 18 60 36 C70 18 94 20 102 38 C110 56 96 80 60 104 Z" fill="{A}"/>`,
    cortes: `<path d="M18 62 L42 62 L50 46 L62 80 L72 56 L102 56" fill="none" stroke="#000" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`,
  },
  /** El mismo corazón sin la línea de pulso (que lo hace ver de clínica): para florería, fotografía y eventos. */
  corazon_liso: {
    nombre: 'corazón',
    dibujo: `<path d="M60 104 C24 80 10 56 18 38 C26 20 50 18 60 36 C70 18 94 20 102 38 C110 56 96 80 60 104 Z" fill="{A}"/>`,
    cortes: `<path d="M30 46 C30 38 35 32 43 31" fill="none" stroke="#000" stroke-width="5" stroke-linecap="round"/>`,
  },

  /* ───────────── Taller, autos y bicis ───────────── */
  engrane: {
    nombre: 'engrane',
    dibujo: `<path d="${engrane(60, 60, 52, 41, 9)}" fill="{A}"/><circle cx="60" cy="60" r="14" fill="{B}"/>`,
    cortes: `<circle cx="60" cy="60" r="17" fill="none" stroke="#000" stroke-width="3.5"/><circle cx="60" cy="60" r="7" fill="#000"/>`,
  },
  llave: {
    nombre: 'llave de taller',
    dibujo: `<g transform="rotate(45 60 60)"><circle cx="60" cy="22" r="22" fill="{A}"/><rect x="51" y="30" width="18" height="84" rx="9" fill="{A}"/></g>`,
    cortes: `<g transform="rotate(45 60 60)"><rect x="52" y="-2" width="16" height="24" rx="2" fill="#000"/><circle cx="60" cy="100" r="5" fill="#000"/></g>`,
  },
  tuerca: {
    nombre: 'tuerca',
    dibujo: `<path d="M60 8 L105 34 L105 86 L60 112 L15 86 L15 34 Z" fill="{A}" stroke="{A}" stroke-width="6" stroke-linejoin="round"/>`,
    cortes: `<circle cx="60" cy="60" r="20" fill="#000"/><circle cx="60" cy="60" r="31" fill="none" stroke="#000" stroke-width="3"/>`,
  },
  bici: {
    nombre: 'bicicleta',
    dibujo: `
      <circle cx="28" cy="80" r="21" fill="none" stroke="{A}" stroke-width="7"/>
      <circle cx="92" cy="80" r="21" fill="none" stroke="{A}" stroke-width="7"/>
      <path d="M28 80 L50 48 L60 80 Z M50 48 L84 48 L60 80 M84 48 L92 80 M84 48 L80 34 L94 32 M50 48 L46 36" fill="none" stroke="{A}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="34" y="31" width="22" height="7" rx="3.5" fill="{B}"/>
      <circle cx="60" cy="80" r="7" fill="{B}"/>`,
  },
  rueda: {
    nombre: 'rueda de bici',
    dibujo: `
      <circle cx="60" cy="60" r="46" fill="none" stroke="{A}" stroke-width="10"/>
      <circle cx="60" cy="60" r="36" fill="none" stroke="{A}" stroke-width="3"/>
      ${Array.from({ length: 12 }, (_, i) => {
        const a = (i * Math.PI) / 6;
        return `<path d="M${(60 + 10 * Math.cos(a)).toFixed(1)} ${(60 + 10 * Math.sin(a)).toFixed(1)} L${(60 + 36 * Math.cos(a + 0.35)).toFixed(1)} ${(60 + 36 * Math.sin(a + 0.35)).toFixed(1)}" stroke="{A}" stroke-width="2.6"/>`;
      }).join('')}
      <circle cx="60" cy="60" r="11" fill="{B}"/>`,
    cortes: `<circle cx="60" cy="60" r="4" fill="#000"/>`,
  },
  auto: {
    nombre: 'auto',
    dibujo: `
      <path d="M8 80 L8 64 C8 58 12 55 18 54 L32 51 L44 36 C47 32 51 30 56 30 L80 30 C85 30 89 32 92 36 L102 50 L108 52 C113 54 114 58 114 62 L114 80 L104 80 C104 64 78 64 78 80 L44 80 C44 64 18 64 18 80 Z" fill="{A}"/>
      <circle cx="31" cy="82" r="12" fill="{A}"/>
      <circle cx="91" cy="82" r="12" fill="{A}"/>
      <rect x="98" y="58" width="12" height="6" rx="3" fill="{B}"/>`,
    cortes: `
      <path d="M44 50 L52 38 C54 36 56 35 58 35 L62 35 L62 50 Z" fill="#000"/>
      <path d="M68 35 L78 35 C81 35 84 36 86 39 L93 50 L68 50 Z" fill="#000"/>
      <circle cx="31" cy="82" r="4.5" fill="#000"/><circle cx="91" cy="82" r="4.5" fill="#000"/>`,
  },
  pesa: {
    nombre: 'pesa',
    dibujo: `
      <rect x="30" y="54" width="60" height="12" rx="4" fill="{A}"/>
      <rect x="12" y="30" width="16" height="60" rx="5" fill="{A}"/>
      <rect x="92" y="30" width="16" height="60" rx="5" fill="{A}"/>
      <rect x="2" y="42" width="10" height="36" rx="4" fill="{B}"/>
      <rect x="108" y="42" width="10" height="36" rx="4" fill="{B}"/>`,
  },

  /* ───────────── Música y tecnología ───────────── */
  guitarra: {
    nombre: 'guitarra',
    dibujo: `
      <path d="M66 54 L100 20" stroke="{A}" stroke-width="10" stroke-linecap="round"/>
      <rect x="94" y="6" width="16" height="24" rx="4" transform="rotate(45 102 18)" fill="{B}"/>
      <circle cx="40" cy="82" r="28" fill="{A}"/>
      <circle cx="62" cy="60" r="20" fill="{A}"/>`,
    cortes: `<circle cx="50" cy="72" r="9" fill="#000"/><rect x="22" y="88" width="22" height="6" rx="3" transform="rotate(-45 33 91)" fill="#000"/>`,
  },
  nota: {
    nombre: 'notas musicales',
    dibujo: `
      <ellipse cx="34" cy="92" rx="16" ry="12" transform="rotate(-20 34 92)" fill="{A}"/>
      <ellipse cx="86" cy="80" rx="16" ry="12" transform="rotate(-20 86 80)" fill="{A}"/>
      <rect x="44" y="26" width="8" height="66" rx="2" fill="{A}"/>
      <rect x="96" y="16" width="8" height="64" rx="2" fill="{A}"/>
      <path d="M44 26 L104 14 L104 30 L44 42 Z" fill="{B}"/>`,
  },
  audifonos: {
    nombre: 'audífonos',
    dibujo: `
      <path d="M18 74 L18 60 C18 36 36 18 60 18 C84 18 102 36 102 60 L102 74" fill="none" stroke="{A}" stroke-width="9" stroke-linecap="round"/>
      <rect x="8" y="62" width="28" height="44" rx="12" fill="{A}"/>
      <rect x="84" y="62" width="28" height="44" rx="12" fill="{A}"/>
      <rect x="28" y="70" width="10" height="28" rx="5" fill="{B}"/>
      <rect x="82" y="70" width="10" height="28" rx="5" fill="{B}"/>`,
  },
  laptop: {
    nombre: 'laptop',
    dibujo: `
      <rect x="20" y="20" width="80" height="58" rx="7" fill="{A}"/>
      <rect x="29" y="29" width="62" height="40" rx="3" fill="{B}"/>
      <path d="M6 84 L114 84 L108 96 C107 98 105 99 103 99 L17 99 C15 99 13 98 12 96 Z" fill="{A}"/>`,
    cortes: `<rect x="27" y="27" width="66" height="44" rx="4" fill="none" stroke="#000" stroke-width="2.6"/><rect x="48" y="84" width="24" height="5" rx="2" fill="#000"/><rect x="20" y="80" width="80" height="3" fill="#000"/>`,
  },
  chip: {
    nombre: 'chip',
    dibujo: `
      <rect x="28" y="28" width="64" height="64" rx="10" fill="{A}"/>
      ${[42, 60, 78].map((v) => `<rect x="${v - 3.5}" y="10" width="7" height="16" rx="3" fill="{A}"/><rect x="${v - 3.5}" y="94" width="7" height="16" rx="3" fill="{A}"/><rect x="10" y="${v - 3.5}" width="16" height="7" rx="3" fill="{A}"/><rect x="94" y="${v - 3.5}" width="16" height="7" rx="3" fill="{A}"/>`).join('')}
      <rect x="44" y="44" width="32" height="32" rx="5" fill="{B}"/>`,
    cortes: `<rect x="41" y="41" width="38" height="38" rx="7" fill="none" stroke="#000" stroke-width="3"/>`,
  },
  cubo: {
    nombre: 'pieza en 3D',
    dibujo: `
      <path d="M60 10 L104 34 L60 58 L16 34 Z" fill="{B}"/>
      <path d="M16 34 L60 58 L60 110 L16 86 Z" fill="{A}"/>
      <path d="M104 34 L60 58 L60 110 L104 86 Z" fill="{A}" opacity="0.82"/>`,
    cortes: `<path d="M16 34 L60 58 L104 34 M60 58 L60 110" fill="none" stroke="#000" stroke-width="4" stroke-linejoin="round"/>`,
  },

  /* ───────────── Salud y bienestar ───────────── */
  hoja: {
    nombre: 'hoja',
    dibujo: `<path d="M20 100 C14 52 50 16 104 14 C106 68 72 104 20 100 Z" fill="{A}"/>`,
    cortes: `
      <path d="M22 98 C46 74 68 50 96 22" fill="none" stroke="#000" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M44 76 L42 56 M60 60 L58 40 M50 70 L70 70 M66 54 L86 52" fill="none" stroke="#000" stroke-width="3.4" stroke-linecap="round"/>`,
  },
  cruz: {
    nombre: 'cruz de salud',
    dibujo: `<circle cx="60" cy="60" r="50" fill="none" stroke="{B}" stroke-width="7"/><rect x="47" y="22" width="26" height="76" rx="7" fill="{A}"/><rect x="22" y="47" width="76" height="26" rx="7" fill="{A}"/>`,
  },
  diente: {
    nombre: 'diente',
    dibujo: `<path d="M30 20 C42 12 52 20 60 20 C68 20 78 12 90 20 C104 30 98 58 92 72 C88 84 86 106 77 106 C69 106 68 82 60 82 C52 82 51 106 43 106 C34 106 32 84 28 72 C22 58 16 30 30 20 Z" fill="{A}"/>`,
    cortes: `<path d="M34 40 C36 32 42 28 50 28" fill="none" stroke="#000" stroke-width="5" stroke-linecap="round"/>`,
  },
  huella: {
    nombre: 'huella',
    dibujo: `
      <path d="M60 58 C76 58 92 74 92 88 C92 100 82 104 72 102 C66 101 64 98 60 98 C56 98 54 101 48 102 C38 104 28 100 28 88 C28 74 44 58 60 58 Z" fill="{A}"/>
      <ellipse cx="26" cy="50" rx="10" ry="13" transform="rotate(-20 26 50)" fill="{A}"/>
      <ellipse cx="46" cy="30" rx="10" ry="14" transform="rotate(-8 46 30)" fill="{A}"/>
      <ellipse cx="74" cy="30" rx="10" ry="14" transform="rotate(8 74 30)" fill="{A}"/>
      <ellipse cx="94" cy="50" rx="10" ry="13" transform="rotate(20 94 50)" fill="{A}"/>`,
  },

  /* ───────────── Comunidad de negocios ───────────── */
  personas: {
    nombre: 'personas',
    // Tres personas juntas, la del centro al frente; el corte de su contorno las separa aunque vaya en un solo color.
    dibujo: `
      <circle cx="26" cy="47" r="12" fill="{B}"/>
      <circle cx="94" cy="47" r="12" fill="{B}"/>
      <path d="M4 100 C4 82 13 70 26 70 C39 70 48 82 48 100 Z" fill="{B}"/>
      <path d="M72 100 C72 82 81 70 94 70 C107 70 116 82 116 100 Z" fill="{B}"/>
      <circle cx="60" cy="36" r="17" fill="{A}"/>
      <path d="M30 108 L30 98 C30 76 43 63 60 63 C77 63 90 76 90 98 L90 108 Z" fill="{A}"/>`,
    cortes: `<path d="M30 108 L30 98 C30 76 43 63 60 63 C77 63 90 76 90 98 L90 108" fill="none" stroke="#000" stroke-width="6" stroke-linejoin="round"/>`,
  },

  /* ───────────── Eventos y fiestas ───────────── */
  globos: {
    nombre: 'globos',
    // Dos globos con su hilo; el corte en arco los separa aunque el ícono vaya en un solo color.
    dibujo: `
      <path d="M46 82 C40 92 54 100 50 112" fill="none" stroke="{A}" stroke-width="4" stroke-linecap="round"/>
      <path d="M80 72 C86 84 70 96 74 112" fill="none" stroke="{B}" stroke-width="4" stroke-linecap="round"/>
      <ellipse cx="46" cy="46" rx="27" ry="32" fill="{A}"/>
      <path d="M41 77 L51 77 L46 84 Z" fill="{A}"/>
      <ellipse cx="80" cy="38" rx="23" ry="28" fill="{B}"/>
      <path d="M75 65 L85 65 L80 72 Z" fill="{B}"/>`,
    cortes: `
      <path d="M63.3 14.3 A26 31 0 0 0 63.3 61.7" fill="none" stroke="#000" stroke-width="4" stroke-linecap="round"/>
      <path d="M33 30 C36 24 41 21 46 20" fill="none" stroke="#000" stroke-width="5" stroke-linecap="round"/>
      <path d="M71 20 C74 16 78 14 82 14" fill="none" stroke="#000" stroke-width="4" stroke-linecap="round"/>`,
  },
} satisfies Record<string, DefIcono>;

export type NombreIcono = keyof typeof ICONOS;
export const NOMBRES_ICONOS = Object.keys(ICONOS) as NombreIcono[];

let contador = 0;

/**
 * Devuelve el ícono como grupo SVG en su retícula de 120×120.
 * `mono`: un solo color (p. ej. blanco para fondos oscuros); los cortes quedan transparentes de verdad.
 */
export function iconoSvg(nombre: NombreIcono, colores: { a: string; b: string; mono?: string | null }): string {
  const def: DefIcono = ICONOS[nombre] ?? ICONOS.destello;
  const a = colores.mono ?? colores.a;
  const b = colores.mono ?? colores.b;
  const cuerpo = def.dibujo.replace(/\{A\}/g, a).replace(/\{B\}/g, b);
  if (!def.cortes) return `<g>${cuerpo}</g>`;
  const id = `mi${++contador}`;
  return `<g><defs><mask id="${id}" maskUnits="userSpaceOnUse" x="-20" y="-20" width="160" height="160"><rect x="-20" y="-20" width="160" height="160" fill="#fff"/>${def.cortes}</mask></defs><g mask="url(#${id})">${cuerpo}</g></g>`;
}

/** Ícono como documento SVG completo (para incrustarlo como imagen). */
export function iconoDocumento(nombre: NombreIcono, colores: { a: string; b: string; mono?: string | null }, lado = 240): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${lado}" height="${lado}" viewBox="0 0 120 120">${iconoSvg(nombre, colores)}</svg>`;
}

/**
 * Ícono sin máscaras: el dibujo en un color y los cortes pintados encima con otro (el del fondo donde
 * va). Sirve para insignias de color sólido y para armar máscaras de recorte (dibujo negro, cortes blancos).
 */
export function iconoSilueta(nombre: NombreIcono, colorDibujo: string, colorCortes: string, colorB?: string): string {
  const def: DefIcono = ICONOS[nombre] ?? ICONOS.destello;
  const cuerpo = def.dibujo.replace(/\{A\}/g, colorDibujo).replace(/\{B\}/g, colorB ?? colorDibujo);
  const cortes = (def.cortes ?? '').replace(/#000\b/g, colorCortes);
  return `<g>${cuerpo}${cortes}</g>`;
}

