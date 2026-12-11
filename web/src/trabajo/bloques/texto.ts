/**
 * Una solución en texto plano: lo que se copia o se guarda cuando el entregable no trae archivos.
 * Solo usa lo que viene en los bloques (nunca agrega datos). Función pura: texto.test.ts.
 */
import type { BloqueVista } from '../../../../shared/contrato';

const esEnlaceExterno = (url: string) => /^https?:\/\//i.test(url);

function estrellas(n: number | null): string {
  if (n === null || !Number.isFinite(n)) return 'sin calificación';
  const llenas = Math.max(0, Math.min(5, Math.round(n)));
  return `${'★'.repeat(llenas)}${'☆'.repeat(5 - llenas)}`;
}

/** Un bloque en líneas de texto. Devuelve [] si no tiene nada que leer. */
export function lineasDeBloque(b: BloqueVista): string[] {
  switch (b.tipo) {
    case 'texto':
      return [...(b.titulo ? [b.titulo.toUpperCase()] : []), b.texto];
    case 'aviso':
      return [`Nota: ${b.texto}`];
    case 'imagen':
      return [`[Imagen] ${b.titulo ? `${b.titulo}: ` : ''}${b.alt}`];
    case 'galeria':
      return [...(b.titulo ? [b.titulo.toUpperCase()] : []), ...b.imagenes.map((i) => `[Imagen] ${i.pie ? `${i.pie}: ` : ''}${i.alt}`)];
    case 'opciones':
      return [
        b.pregunta.toUpperCase(),
        ...b.opciones.map((o) => `- ${o.titulo}${o.descripcion ? `: ${o.descripcion}` : ''}${b.elegida === o.id ? ' (la que elegiste)' : ''}`),
      ];
    case 'paleta':
      return [(b.titulo ?? 'Colores').toUpperCase(), ...b.colores.map((c) => `- ${c.nombre}: ${c.hex.toUpperCase()}${c.uso ? ` (${c.uso})` : ''}`)];
    case 'tipografias':
      return [(b.titulo ?? 'Tipografías').toUpperCase(), ...b.fuentes.map((f) => `- ${f.rol}: ${f.familia}. Ejemplo: "${f.muestra}"`)];
    case 'publicaciones':
      return [
        ...(b.titulo ? [b.titulo.toUpperCase()] : []),
        ...b.publicaciones.flatMap((p) => [
          '',
          `${p.dia}${p.hora ? ` · ${p.hora}` : ''} · ${p.red}`,
          p.texto,
          ...(p.hashtags.length ? [p.hashtags.join(' ')] : []),
        ]),
      ];
    case 'calendario':
      return [
        (b.titulo ?? 'Calendario').toUpperCase(),
        ...b.dias.map((d) => `- ${d.dia}${d.fecha ? ` (${d.fecha})` : ''} · ${d.red}${d.hora ? ` · ${d.hora}` : ''}: ${d.titulo}`),
      ];
    case 'guion':
      return [
        `${b.titulo.toUpperCase()}${b.duracion ? ` (${b.duracion})` : ''}`,
        ...b.escenas.flatMap((e) => [`${e.momento}`, `   Se ve: ${e.seVe}`, `   Se dice: "${e.seDice}"`]),
      ];
    case 'tabla':
      return [...(b.titulo ? [b.titulo.toUpperCase()] : []), b.columnas.join(' | '), ...b.filas.map((f) => f.join(' | '))];
    case 'pasos':
      return [
        ...(b.titulo ? [b.titulo.toUpperCase()] : []),
        ...b.pasos.flatMap((p, i) => [
          `${i + 1}. ${p.titulo}`,
          ...(p.detalle ? [`   ${p.detalle}`] : []),
          ...(p.enlace ? [`   ${p.enlace.texto}: ${p.enlace.url}`] : []),
        ]),
      ];
    case 'campos':
      return [...(b.titulo ? [b.titulo.toUpperCase()] : []), ...b.campos.flatMap((c) => [`${c.etiqueta}:`, c.valor, ''])].filter(
        (l, i, todas) => !(l === '' && i === todas.length - 1),
      );
    case 'resenas':
      return [
        ...(b.titulo ? [b.titulo.toUpperCase()] : []),
        ...b.resenas.flatMap((r) => [
          '',
          `${r.autor} (${estrellas(r.estrellas)}${r.fecha ? `, ${r.fecha}` : ''})`,
          `Reseña: "${r.texto}"`,
          `Tu respuesta: ${r.respuesta}`,
          ...(r.fuenteUrl ? [`Dónde está: ${r.fuenteUrl}`] : []),
        ]),
      ];
    case 'qr':
      return [...(b.titulo ? [b.titulo.toUpperCase()] : []), `Tu código QR lleva a: ${b.destino}`, ...(b.mensaje ? [b.mensaje] : [])];
    case 'sitio':
      return esEnlaceExterno(b.url) ? [`${b.titulo ?? 'Tu página'}: ${b.url}`] : [];
    case 'anuncio':
      return [
        `ANUNCIO PARA ${b.plataforma.toUpperCase()}`,
        `Titular: ${b.titular}`,
        `Texto: ${b.texto}`,
        ...(b.boton ? [`Botón: ${b.boton}`] : []),
        ...(b.publico ? [`A quién se lo mostramos: ${b.publico}`] : []),
        ...(b.presupuesto ? [`Presupuesto sugerido: ${b.presupuesto}`] : []),
      ];
    case 'archivo':
      return [`[Archivo] ${b.titulo ? `${b.titulo}: ` : ''}${b.archivo.nombre}`];
    case 'enlace':
      return esEnlaceExterno(b.url) ? [`${b.texto}: ${b.url}`] : [b.texto];
    default:
      return [];
  }
}

/** Toda la solución en un texto que se puede guardar como .txt. */
export function textoDeBloques(titulo: string, bloques: BloqueVista[], negocio?: string | null): string {
  const partes = bloques.map(lineasDeBloque).filter((l) => l.length > 0);
  const cabeza = [titulo, ...(negocio ? [`Para ${negocio}`] : []), '='.repeat(Math.min(48, Math.max(12, titulo.length)))];
  const cuerpo = partes.map((l) => l.join('\n').trim()).join('\n\n');
  return `${cabeza.join('\n')}\n\n${cuerpo}\n\nHecho con DeskANT de Punto Empresarios Club.\n`;
}

/** Guion o publicación listos para pegar. */
export function textoDeGuion(b: Extract<BloqueVista, { tipo: 'guion' }>): string {
  return lineasDeBloque(b).join('\n');
}

/** Tabla con tabuladores: se pega directo en una hoja de cálculo. */
export function tablaConTabuladores(columnas: string[], filas: string[][]): string {
  const limpia = (c: string) => c.replace(/[\t\r\n]+/g, ' ');
  return [columnas, ...filas].map((f) => f.map(limpia).join('\t')).join('\n');
}

/** Imágenes y archivos que trae la vista previa (para armar la descarga cuando no hay archivos). */
export function archivosDeBloques(bloques: BloqueVista[]): { url: string; nombre: string }[] {
  const piezas: { url: string; nombre: string }[] = [];
  const poner = (url: string | null | undefined, nombre: string) => {
    if (url && !piezas.some((p) => p.url === url)) piezas.push({ url, nombre });
  };
  for (const b of bloques) {
    switch (b.tipo) {
      case 'imagen':
        poner(b.url, b.titulo ?? b.alt);
        break;
      case 'galeria':
        b.imagenes.forEach((i) => poner(i.url, i.pie ?? i.alt));
        break;
      case 'opciones': {
        // Si ya eligió, solo va la elegida; si no, todas para que las compare.
        const elegida = b.opciones.find((o) => o.id === b.elegida);
        (elegida ? [elegida] : b.opciones).forEach((o) => poner(o.imagenUrl, `opcion ${o.titulo}`));
        break;
      }
      case 'publicaciones':
        b.publicaciones.forEach((p, i) => poner(p.imagenUrl, `${i + 1} ${p.dia}`));
        break;
      case 'qr':
        poner(b.imagenUrl, b.titulo ?? 'codigo qr');
        break;
      case 'anuncio':
        poner(b.imagenUrl, `anuncio ${b.plataforma}`);
        break;
      case 'archivo':
        poner(b.archivo.url, b.archivo.nombre.replace(/\.[a-z0-9]{2,5}$/i, ''));
        break;
      case 'tipografias':
        b.fuentes.forEach((f) => poner(f.archivoUrl, f.familia));
        break;
      default:
        break;
    }
  }
  return piezas.slice(0, 40);
}
