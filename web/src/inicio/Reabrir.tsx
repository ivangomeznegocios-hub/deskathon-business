/**
 * Al abrir la página no se pudo llegar a tu negocio (sin internet o el servidor no contesta).
 * Antes aparecía la pantalla de inicio, como si el negocio se hubiera perdido, y el dueño podía empezar otro
 * encima. Aquí se dice qué pasa, se vuelve a intentar solo (cada rato y al regresar la conexión) y, si de
 * verdad quiere, puede empezar con otro negocio (con confirmación). Carril A3.
 */
import { useEffect, useRef, useState } from 'react';
import { ES_SIMULADO, acciones } from '../estado';
import { plataforma } from '../plataforma';
import { RetratoHormiga } from '../hormiguero';

const ESPERAS_MS = [5_000, 10_000, 20_000, 30_000];

/**
 * Si había un negocio guardado (en la liga o en la memoria) y no se pudo abrir por la conexión, devuelve
 * su id. Si el negocio ya no existe (el servidor dice "no existe"), devuelve null y se empieza de cero.
 */
export async function negocioSinAbrir(): Promise<string | null> {
  if (ES_SIMULADO) return null;
  const id = new URLSearchParams(window.location.search).get('n') ?? (await plataforma.leer('negocio'));
  if (!id) return null;
  try {
    const r = await fetch(`${plataforma.origenApi}/api/negocios/${encodeURIComponent(id)}`);
    return r.status === 404 ? null : id;
  } catch {
    return id;
  }
}

export function Reabrir({ alAbrir, alEmpezarOtro }: { alAbrir: () => void; alEmpezarOtro: () => void }) {
  const [intentando, setIntentando] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const intentos = useRef(0);
  const ocupado = useRef(false);
  const vivo = useRef(true);

  async function intentar() {
    if (ocupado.current) return;
    ocupado.current = true;
    setIntentando(true);
    const ok = await acciones.retomar();
    ocupado.current = false;
    if (!vivo.current) return;
    setIntentando(false);
    if (ok) alAbrir();
    else intentos.current++;
  }

  // Se vuelve a intentar solo: cada vez un poco más espaciado, y en cuanto regresa la conexión.
  useEffect(() => {
    vivo.current = true;
    let reloj: ReturnType<typeof setTimeout> | null = null;
    const programar = () => {
      const espera = ESPERAS_MS[Math.min(intentos.current, ESPERAS_MS.length - 1)];
      reloj = setTimeout(async () => {
        await intentar();
        if (vivo.current) programar();
      }, espera);
    };
    programar();
    const alVolver = () => void intentar();
    window.addEventListener('online', alVolver);
    return () => {
      vivo.current = false;
      if (reloj) clearTimeout(reloj);
      window.removeEventListener('online', alVolver);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="inicio">
      <section className="inicio__tarjeta tarjeta reabrir" aria-labelledby="reabrir-titulo">
        <div className="reabrir__cabeza">
          <RetratoHormiga clave="gerenta" tamano={48} estado="trabajando" />
          <div>
            <h1 className="reabrir__titulo" id="reabrir-titulo">
              No pudimos abrir tu negocio
            </h1>
            <p className="reabrir__texto">Puede ser la conexión. No se perdió nada: en cuanto vuelva, lo abrimos tal como lo dejaste.</p>
          </div>
        </div>
        <p className="reabrir__estado" role="status" aria-live="polite">
          {intentando ? 'Buscando tu negocio…' : 'Lo intento otra vez en un momento.'}
        </p>
        <button type="button" className="boton boton--principal boton--grande boton--ancho" onClick={() => void intentar()} disabled={intentando}>
          {intentando ? 'Intentando…' : 'Intentar de nuevo'}
        </button>
        {!confirmar ? (
          <button type="button" className="boton boton--fantasma" onClick={() => setConfirmar(true)}>
            Empezar con otro negocio
          </button>
        ) : (
          <div className="confirmar confirmar--neutro" role="group" aria-label="Empezar con otro negocio">
            <p className="confirmar__texto">Tu negocio no se borra: lo puedes volver a abrir con su liga privada. ¿Empezamos con otro?</p>
            <div className="confirmar__botones">
              <button type="button" className="boton boton--suave" onClick={() => void acciones.empezarDeNuevo().then(alEmpezarOtro)}>
                Sí, empezar otro
              </button>
              <button type="button" className="boton boton--fantasma" onClick={() => setConfirmar(false)}>
                Mejor espero
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
