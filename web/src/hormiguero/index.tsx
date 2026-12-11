/**
 * CARRIL A1: esta carpeta es tuya. Conserva estos nombres exportados (los usa el carril A2):
 *
 *   <Hormiguero />                       lienzo pixel completo; lee el estado y la vista por su cuenta.
 *   <RetratoHormiga clave tamano estado/> mini-retrato pixel para dock, encabezados de ficha y chat.
 *
 * Lo de abajo es un marcador provisional para que todo compile mientras llega lo real.
 */
import { ELENCO, type ClaveHormiga, type EstadoHormiga } from '../../../shared/contrato';
import { useEstado } from '../estado';

export interface PropsHormiguero {
  className?: string;
}

export function Hormiguero({ className }: PropsHormiguero) {
  const estado = useEstado();
  return (
    <div className={className} style={{ background: 'var(--tierra-1)', color: '#fff', padding: 16, minHeight: 200, fontFamily: 'var(--fuente-pixel)' }}>
      Hormiguero (carril A1) · {estado?.camaras.length ?? 0} cámaras
    </div>
  );
}

export interface PropsRetrato {
  clave: ClaveHormiga;
  /** Lado en px (se dibuja con pixeles nítidos). Por defecto 40. */
  tamano?: number;
  /** Para animar según el estado del dock. */
  estado?: EstadoHormiga | null;
  className?: string;
}

export function RetratoHormiga({ clave, tamano = 40, className }: PropsRetrato) {
  return (
    <span
      className={className}
      role="img"
      aria-label={ELENCO[clave].nombre}
      style={{ display: 'inline-block', width: tamano, height: tamano, borderRadius: 6, background: ELENCO[clave].color }}
    />
  );
}
