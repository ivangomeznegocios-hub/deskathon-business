/**
 * Imagen propia o pública con respaldo: si no carga (por ejemplo, en el panel de Deska una imagen de
 * otro sitio está bloqueada), se muestra un recuadro amable en vez de un ícono roto.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { urlPropia } from '../estado';
import { IconoFoto } from './iconos';

interface Props {
  src: string | null | undefined;
  alt: string;
  className?: string;
  respaldo?: ReactNode;
  /** Carga perezosa (por defecto sí). */
  perezosa?: boolean;
}

export function Imagen({ src, alt, className, respaldo, perezosa = true }: Props) {
  const url = urlPropia(src);
  const [fallo, setFallo] = useState(false);

  useEffect(() => setFallo(false), [url]);

  if (!url || fallo) {
    return (
      <span className={`imagen-respaldo ${className ?? ''}`} role={alt ? 'img' : undefined} aria-label={alt || undefined}>
        {respaldo ?? <IconoFoto tamano={22} />}
      </span>
    );
  }
  return <img src={url} alt={alt} className={className} loading={perezosa ? 'lazy' : 'eager'} decoding="async" onError={() => setFallo(true)} />;
}
