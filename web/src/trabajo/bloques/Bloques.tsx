/**
 * Dibujante genérico de "Tu solución ya hecha": cualquier entregable se dibuja con sus bloques
 * (`BloqueVista` en shared/contrato.ts) sin saber de qué tipo es. El orden es el orden de lectura.
 * Un tipo que esta versión no conoce simplemente no se dibuja.
 */
import type { BloqueVista } from '../../../../shared/contrato';
import { BloqueArchivo, BloqueAviso, BloqueEnlace, BloqueGaleria, BloqueImagen, BloqueTexto } from './basicos';
import { BloqueQr, BloqueResenas } from './google';
import { BloqueCampos, BloquePasos, BloqueTabla } from './listas';
import { BloqueOpciones, BloquePaleta, BloqueTipografias } from './marca';
import { BloqueAnuncio, BloqueCalendario, BloqueGuion, BloquePublicaciones } from './redes';
import { BloqueSitio } from './Sitio';

export interface ContextoBloques {
  /** Elegir una opción (logo, estilo…). Sin esto, las opciones se ven pero no se eligen. */
  alElegir?: (opcion: string) => void;
  /** Mientras se rehace con lo que eligió, no se vuelve a elegir. */
  ocupado?: boolean;
  /** Nombre del negocio (vista del anuncio). */
  negocio?: string | null;
}

export function Bloque({ bloque, contexto = {} }: { bloque: BloqueVista; contexto?: ContextoBloques }) {
  switch (bloque.tipo) {
    case 'texto':
      return <BloqueTexto b={bloque} />;
    case 'aviso':
      return <BloqueAviso b={bloque} />;
    case 'imagen':
      return <BloqueImagen b={bloque} />;
    case 'galeria':
      return <BloqueGaleria b={bloque} />;
    case 'opciones':
      return <BloqueOpciones b={bloque} alElegir={contexto.alElegir} ocupado={contexto.ocupado} />;
    case 'paleta':
      return <BloquePaleta b={bloque} />;
    case 'tipografias':
      return <BloqueTipografias b={bloque} />;
    case 'publicaciones':
      return <BloquePublicaciones b={bloque} />;
    case 'calendario':
      return <BloqueCalendario b={bloque} />;
    case 'guion':
      return <BloqueGuion b={bloque} />;
    case 'tabla':
      return <BloqueTabla b={bloque} />;
    case 'pasos':
      return <BloquePasos b={bloque} />;
    case 'campos':
      return <BloqueCampos b={bloque} />;
    case 'resenas':
      return <BloqueResenas b={bloque} />;
    case 'qr':
      return <BloqueQr b={bloque} />;
    case 'sitio':
      return <BloqueSitio b={bloque} />;
    case 'anuncio':
      return <BloqueAnuncio b={bloque} negocio={contexto.negocio} />;
    case 'archivo':
      return <BloqueArchivo b={bloque} />;
    case 'enlace':
      return <BloqueEnlace b={bloque} />;
    default:
      return null;
  }
}

export function Bloques({ bloques, contexto }: { bloques: BloqueVista[]; contexto?: ContextoBloques }) {
  return (
    <div className="bloques">
      {bloques.map((b, i) => (
        <Bloque key={`${i}-${b.tipo}`} bloque={b} contexto={contexto} />
      ))}
    </div>
  );
}

/** ¿Falta que el dueño elija una opción antes de aprobar? */
export function faltaElegir(bloques: BloqueVista[]): boolean {
  return bloques.some((b) => b.tipo === 'opciones' && b.elegida === null && b.opciones.length > 0);
}
