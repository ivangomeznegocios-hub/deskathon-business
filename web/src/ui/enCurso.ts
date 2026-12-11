/**
 * Un botón que pide algo al servidor y cuyo resultado llega después por el sondeo (por ejemplo "Activarla"):
 * se queda en "Llamándola…" hasta que el cambio llega (el botón desaparece solo) y no vuelve a ofrecerse
 * antes de tiempo (hallazgo H-24). Si algo falla (aparece el aviso de error) o pasa demasiado tiempo, se
 * vuelve a ofrecer. Carril A3.
 */
import { useEffect, useState } from 'react';
import { useSesion } from '../estado';

export function useEnCurso(maximoMs = 15_000): readonly [string | null, (clave: string | null) => void] {
  const [enCurso, setEnCurso] = useState<string | null>(null);
  const { error } = useSesion();
  useEffect(() => {
    if (!enCurso) return;
    const t = setTimeout(() => setEnCurso(null), maximoMs);
    return () => clearTimeout(t);
  }, [enCurso, maximoMs]);
  useEffect(() => {
    if (error) setEnCurso(null);
  }, [error]);
  return [enCurso, setEnCurso] as const;
}
