/**
 * Escena 0 · Superficie (documento visual §5): bienvenida cálida y cero fricción.
 * El carril A1 dibuja la escena pixel (cielo, nubes, pasto, montículo y la Gerenta saludando);
 * aquí va el título pixel, el subtítulo y la tarjeta de inicio.
 */
import { useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { acciones, useSesion } from '../estado';
import { RetratoHormiga } from '../hormiguero';
import { mensajeLlano, urlCorta } from '../ui/formato';
import { IconoEnlace } from '../ui/iconos';
import { BotonMicrofono, HAY_MICROFONO, unirDictado } from '../ui/Microfono';
import { IconoRed, NOMBRE_RED, redDeUrl } from '../ui/Redes';
import { detectarEnlaces } from './enlaces';

export const EJEMPLOS = ['Vendo pasteles para bodas', 'Vendo guitarras en línea', 'Hago consultoría', 'Impresión 3D'];

/**
 * A4 · En el celular "Empezar" queda abajo de los ejemplos, fuera de la pantalla: al tocar un ejemplo, la
 * tarjeta se desplaza lo justo para que se vea. Solo mueve la caja que se desplaza (no la página de afuera,
 * que dentro del panel de Deska es otra).
 */
function mostrarSiNoSeVe(el: HTMLElement | null): void {
  if (!el) return;
  let caja = el.parentElement;
  while (caja && !(caja.scrollHeight > caja.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(caja).overflowY))) caja = caja.parentElement;
  if (!caja) return;
  const falta = el.getBoundingClientRect().bottom - caja.getBoundingClientRect().bottom + 16;
  if (falta <= 0) return;
  caja.scrollBy({ top: falta, behavior: 'smooth' });
}

export function Inicio() {
  const sesion = useSesion();
  const [texto, setTexto] = useState('');
  const [empece, setEmpece] = useState(false);
  const [falta, setFalta] = useState(false);
  const id = useId();
  const botonEmpezar = useRef<HTMLButtonElement>(null);
  const enlaces = useMemo(() => detectarEnlaces(texto), [texto]);

  const abriendo = sesion.fase === 'cargando' && !empece;
  const llamando = sesion.fase === 'cargando' && empece;

  async function empezar(e?: FormEvent) {
    e?.preventDefault();
    const frase = texto.trim();
    if (!frase) {
      setFalta(true);
      document.getElementById(`${id}-frase`)?.focus();
      return;
    }
    setEmpece(true);
    const ok = await acciones.empezar(frase, enlaces);
    if (!ok) setEmpece(false);
  }

  function alTeclear(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void empezar();
  }

  return (
    <div className="inicio">
      <header className="inicio__cabeza">
        <h1 className="inicio__titulo">Vamos a ver cómo está tu negocio hoy</h1>
        <p className="inicio__subtitulo">Cuéntame a qué te dedicas y pega los enlaces que tengas. Mi equipo de hormiguitas hace el resto.</p>
      </header>

      <form className="inicio__tarjeta tarjeta" onSubmit={empezar} aria-busy={sesion.fase === 'cargando'}>
        {abriendo ? (
          <div className="inicio__abriendo">
            <RetratoHormiga clave="gerenta" tamano={48} estado="trabajando" />
            <p>Abriendo tu hormiguero…</p>
          </div>
        ) : (
          <>
            <label className="inicio__etiqueta" htmlFor={`${id}-frase`}>
              ¿A qué se dedica tu negocio?
            </label>
            <div className="campo-voz">
              <textarea
                id={`${id}-frase`}
                className="campo inicio__campo"
                rows={4}
                value={texto}
                disabled={llamando}
                aria-describedby={`${id}-ayuda`}
                aria-invalid={falta && !texto.trim() ? true : undefined}
                placeholder="Ej.: Vendo pasteles para bodas en Puebla, se llama Dulce Lupita. Mi Instagram es instagram.com/dulcelupita"
                onChange={(e) => {
                  setTexto(e.target.value);
                  if (falta) setFalta(false);
                }}
                onKeyDown={alTeclear}
              />
              <BotonMicrofono
                className="campo-voz__microfono"
                etiqueta="Dictar a qué se dedica tu negocio"
                disabled={llamando}
                alDictar={(dictado) => {
                  setTexto((t) => unirDictado(t, dictado));
                  setFalta(false);
                }}
              />
            </div>
            <p className="inicio__ayuda" id={`${id}-ayuda`}>
              {falta && !texto.trim()
                ? 'Escríbeme aunque sea una frase de lo que vendes, o toca un ejemplo.'
                : `${HAY_MICROFONO ? 'Escríbelo o díctalo con el micrófono' : 'Escríbelo'} como se lo contarías a un amigo. Si tienes redes, página o Google Maps, pega los enlaces aquí mismo.`}
            </p>

            {enlaces.length > 0 && (
              <div className="inicio__enlaces" aria-live="polite">
                <span className="inicio__enlaces-titulo">
                  {enlaces.length === 1 ? 'Encontré 1 enlace:' : `Encontré ${enlaces.length} enlaces:`}
                </span>
                <ul>
                  {enlaces.map((u) => {
                    const red = redDeUrl(u);
                    return (
                      <li key={u}>
                        {red === 'otro' ? <IconoEnlace tamano={14} /> : <IconoRed red={red} tamano={18} etiqueta={NOMBRE_RED[red]} />}
                        {urlCorta(u, 36)}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <div className="inicio__ejemplos">
              <span className="inicio__ejemplos-titulo" id={`${id}-ejemplos`}>
                Ejemplos de un toque:
              </span>
              <div className="inicio__chips" role="group" aria-labelledby={`${id}-ejemplos`}>
                {EJEMPLOS.map((ej) => (
                  <button
                    key={ej}
                    type="button"
                    className={`chip ${texto === ej ? 'chip--elegido' : ''}`}
                    aria-pressed={texto === ej}
                    disabled={llamando}
                    onClick={() => {
                      setTexto(ej);
                      setFalta(false);
                      requestAnimationFrame(() => mostrarSiNoSeVe(botonEmpezar.current));
                    }}
                  >
                    {ej}
                  </button>
                ))}
              </div>
            </div>

            <button ref={botonEmpezar} type="submit" className="boton boton--principal boton--grande inicio__empezar" disabled={llamando}>
              {llamando ? 'Llamando a la Gerenta…' : 'Empezar'}
            </button>
            {sesion.error && !llamando && (
              <p className="inicio__error" role="alert">
                {mensajeLlano(sesion.error)}
              </p>
            )}
            <p className="inicio__confianza">Nada se publica sin tu permiso. Solo usamos lo que es público o lo que tú nos des.</p>
          </>
        )}
      </form>
    </div>
  );
}
