/**
 * Todo avance es una hormiguita trabajando + una frase humana de 3 a 5 palabras. Nunca una rueda.
 */
import type { CSSProperties } from 'react';
import { ELENCO, type ClaveHormiga } from '../../../shared/contrato';
import { RetratoHormiga } from '../hormiguero';

interface Props {
  clave: ClaveHormiga;
  texto: string;
  /** 0–1. Si viene, se muestra la mini barra de avance. */
  progreso?: number | null;
  chico?: boolean;
}

export function Trabajando({ clave, texto, progreso = null, chico = false }: Props) {
  const p = progreso == null ? null : Math.max(0.04, Math.min(1, progreso));
  // Los puntitos ya se animan: sin "…" repetidos al final.
  const frase = texto.replace(/(\s*(…|\.{2,}))+\s*$/, '');
  return (
    <div className={`trabajando ${chico ? 'trabajando--chico' : ''}`} style={{ '--color-hormiga': ELENCO[clave].color } as CSSProperties} role="status">
      <RetratoHormiga clave={clave} tamano={chico ? 28 : 36} estado="trabajando" />
      <div className="trabajando__cuerpo">
        <p className="trabajando__texto">
          {frase}
          <span className="puntitos" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
        </p>
        {p != null && (
          <span className="barra-avance" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p * 100)} aria-label="Avance">
            <span style={{ width: `${p * 100}%` }} />
          </span>
        )}
      </div>
    </div>
  );
}
