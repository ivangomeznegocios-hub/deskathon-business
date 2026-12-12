/**
 * TAREAS DEL DUEÑO (acuerdo D de la vuelta del dueño): las recomendaciones ya no se descargan como nota; son
 * tareas dentro de la habitación ("Abre tu cuenta de TikTok"): Ya lo hice (pide su usuario o enlace si hace
 * falta) · No lo quiero · Después. Todo se puede cambiar después, sin regaños.
 */
import { useState, type FormEvent } from 'react';
import type { ClaveRama, EstadoNegocio, EstadoTarea, Tarea } from '../../../shared/contrato';
import { tareasDe as tareasDeLaCamara } from '../../../shared/reductor';
import { acciones } from '../estado';
import { IconoPalomita, IconoTarea } from '../ui/iconos';
import { BotonMicrofono, unirDictado } from '../ui/Microfono';
import { IconoRed } from '../ui/Redes';

export type TareaVista = Tarea;

/** Tareas de una hormiguita (de todas sus habitaciones). Los negocios guardados antes no traen tareas. */
export function tareasDe(estado: EstadoNegocio, hormiga: ClaveRama): Tarea[] {
  return (estado.tareas ?? []).filter((t) => t.hormiga === hormiga);
}

export function tareasDeCamara(estado: EstadoNegocio, camaraId: string): Tarea[] {
  return tareasDeLaCamara(estado, camaraId);
}

/** Las que todavía esperan al dueño (pendientes o para después). */
export const tareaAbierta = (t: Tarea) => t.estado === 'pendiente' || t.estado === 'despues';

async function marcarTarea(tareaId: string, estado: EstadoTarea, respuesta: string | null = null): Promise<void> {
  await acciones.tarea(tareaId, estado, respuesta);
}

export function Tareas({ tareas, titulo = 'Tus tareas' }: { tareas: TareaVista[]; titulo?: string }) {
  if (tareas.length === 0) return null;
  const abiertas = tareas.filter(tareaAbierta).length;
  return (
    <section className="tareas" aria-label={titulo}>
      <h3 className="bloque-ficha__titulo">
        {titulo}
        {abiertas > 0 && <span className="tareas__cuenta">{abiertas === 1 ? '1 por hacer' : `${abiertas} por hacer`}</span>}
      </h3>
      <ul className="tareas__lista">
        {tareas.map((t) => (
          <Tarea key={t.id} t={t} />
        ))}
      </ul>
    </section>
  );
}

function Tarea({ t }: { t: TareaVista }) {
  const [pidiendo, setPidiendo] = useState(false);
  const [texto, setTexto] = useState(t.respuesta ?? '');
  const [ocupada, setOcupada] = useState<EstadoTarea | null>(null);
  const [cambiar, setCambiar] = useState(false);

  async function marcar(estado: EstadoTarea, respuesta: string | null = null) {
    setOcupada(estado);
    try {
      await marcarTarea(t.id, estado, respuesta);
      setPidiendo(false);
      setCambiar(false);
    } finally {
      setOcupada(null);
    }
  }

  function yaLoHice() {
    if (t.pide) setPidiendo(true);
    else void marcar('hecha');
  }

  function mandar(e: FormEvent) {
    e.preventDefault();
    const limpio = texto.trim();
    if (!limpio) return;
    void marcar('hecha', limpio);
  }

  const abierta = tareaAbierta(t) || cambiar;

  return (
    <li className={`tarea tarea--${t.estado}`}>
      <span className="tarea__icono">{t.red ? <IconoRed red={t.red} tamano={30} /> : <IconoTarea tamano={26} />}</span>
      <div className="tarea__cuerpo">
        <p className="tarea__titulo">{t.titulo}</p>
        {t.detalle && <p className="tarea__detalle">{t.detalle}</p>}

        {t.estado === 'hecha' && !cambiar && (
          <p className="tarea__hecha">
            <IconoPalomita tamano={16} />
            ¡Hecha!{t.respuesta ? ` · ${t.respuesta}` : ''}
            <button type="button" className="enlace-suave" onClick={() => setCambiar(true)}>
              Cambiar
            </button>
          </p>
        )}
        {t.estado === 'descartada' && !cambiar && (
          <p className="tarea__nota">
            Decidiste no hacerla. Está bien.
            <button type="button" className="enlace-suave" onClick={() => setCambiar(true)}>
              Cambiar
            </button>
          </p>
        )}
        {t.estado === 'despues' && !cambiar && <p className="tarea__nota">La dejaste para después. Aquí sigue cuando quieras.</p>}

        {abierta && !pidiendo && (
          <div className="tarea__botones" role="group" aria-label={`¿Qué hacemos con «${t.titulo}»?`}>
            <button type="button" className="boton boton--si boton--chico" disabled={ocupada !== null} onClick={yaLoHice}>
              {ocupada === 'hecha' ? 'Anotando…' : 'Ya lo hice'}
            </button>
            <button type="button" className="boton boton--suave boton--chico" disabled={ocupada !== null} onClick={() => void marcar('descartada')}>
              No lo quiero
            </button>
            {t.estado !== 'despues' && (
              <button type="button" className="boton boton--fantasma boton--chico" disabled={ocupada !== null} onClick={() => void marcar('despues')}>
                Después
              </button>
            )}
          </div>
        )}

        {pidiendo && (
          <form className="tarea__respuesta" onSubmit={mandar}>
            <label className="tarea__pregunta" htmlFor={`tarea-${t.id}`}>
              {t.pide === 'enlace' ? '¡Qué bien! ¿Cuál es tu usuario o el enlace?' : '¡Qué bien! Cuéntanos cómo quedó.'}
            </label>
            <div className="campo-voz campo-voz--renglon">
              <input
                id={`tarea-${t.id}`}
                className="campo"
                value={texto}
                autoFocus
                placeholder={t.pide === 'enlace' ? 'Ej.: @tunegocio o el enlace' : 'Escríbelo aquí'}
                onChange={(e) => setTexto(e.currentTarget.value)}
              />
              <BotonMicrofono className="campo-voz__microfono" etiqueta="Dictar tu respuesta" alDictar={(d) => setTexto((x) => unirDictado(x, d))} />
            </div>
            <div className="tarea__botones">
              <button type="submit" className="boton boton--principal boton--chico" disabled={!texto.trim() || ocupada !== null}>
                {ocupada === 'hecha' ? 'Anotando…' : 'Listo'}
              </button>
              <button type="button" className="boton boton--fantasma boton--chico" onClick={() => setPidiendo(false)}>
                Cancelar
              </button>
            </div>
          </form>
        )}
      </div>
    </li>
  );
}
