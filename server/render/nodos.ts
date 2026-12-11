/**
 * Nodos de satori sin JSX (carril E): `div` e `img` con flexbox por defecto.
 */
export type Estilo = Record<string, string | number | undefined>;
export type Hijo = NodoSatori | string | number | false | null | undefined;
export interface NodoSatori {
  type: string;
  props: Record<string, unknown>;
}

export function div(style: Estilo, ...hijos: (Hijo | Hijo[])[]): NodoSatori {
  const limpios = (hijos.flat() as Hijo[]).filter((c): c is NodoSatori | string | number => c !== false && c !== null && c !== undefined);
  const props: Record<string, unknown> = {
    style: { display: 'flex', boxSizing: 'border-box', ...style },
  };
  if (limpios.length === 1) props.children = limpios[0];
  else if (limpios.length > 1) props.children = limpios;
  return { type: 'div', props };
}

/** Imagen. Con `objectFit: 'contain'` respeta proporción; si no, llena la caja exacta (las fotos se recortan tipo "cover" después). */
export function img(src: string, width: number, height: number, style: Estilo = {}): NodoSatori {
  const esContain = style.objectFit === 'contain';
  return {
    type: 'img',
    props: {
      src,
      width: Math.round(width),
      height: Math.round(height),
      style: { width: Math.round(width), height: Math.round(height), ...style, objectFit: esContain ? 'contain' : 'fill' },
    },
  };
}

export function bytesADataUri(bytes: Uint8Array, mime: string): string {
  return `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`;
}

export function svgADataUri(svg: string): string {
  return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
}
