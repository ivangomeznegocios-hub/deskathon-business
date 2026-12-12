/**
 * Redactor de la plática: texto libre (o dictado con el micrófono) + fotos/capturas. El borrador vive en
 * vista.borradores (no se pierde al cambiar de hormiguita) y las fotos se reducen antes de subir.
 */
import { useEffect, useLayoutEffect, useRef, type KeyboardEvent } from 'react';
import { ELENCO, type ClaveHormiga } from '../../../shared/contrato';
import { leerVista, useVista, vista } from '../estado';
import { RetratoHormiga } from '../hormiguero';
import { IconoCerrar, IconoClip, IconoEnviar } from '../ui/iconos';
import { Imagen } from '../ui/Imagen';
import { BotonMicrofono, unirDictado } from '../ui/Microfono';
import { anotarEscritura, mandarBorrador, quitarAdjunto, quitarProblema, subirArchivos, usePendientes } from './pendientes';

interface Props {
  hilo: ClaveHormiga;
  camaraId?: string | null;
  /** Texto del campo vacío. */
  invitacion?: string;
}

const TACTIL = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;

export function Redactor({ hilo, camaraId = null, invitacion }: Props) {
  const v = useVista();
  const pendientes = usePendientes();
  const campo = useRef<HTMLTextAreaElement>(null);
  const entrada = useRef<HTMLInputElement>(null);
  const texto = v.borradores[hilo] ?? '';
  const adjuntos = pendientes.adjuntos[hilo] ?? [];
  const subiendo = pendientes.subiendo[hilo] ?? null;
  const problema = pendientes.problema[hilo] ?? null;
  const nombre = ELENCO[hilo].nombre;
  const puedeMandar = (texto.trim().length > 0 || adjuntos.length > 0) && !subiendo;

  // Crece con el texto hasta ~5 renglones.
  useLayoutEffect(() => {
    const el = campo.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 148)}px`;
  }, [texto]);

  useEffect(() => {
    if (!problema) return;
    const reloj = setTimeout(() => quitarProblema(hilo), 8000);
    return () => clearTimeout(reloj);
  }, [problema, hilo]);

  async function enviar() {
    if (!puedeMandar) return;
    await mandarBorrador(hilo, texto, camaraId);
  }

  function alTeclear(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !TACTIL && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void enviar();
    }
  }

  /** Lo dictado cae en la caja (no se manda solo): el dueño lo revisa y toca "Mandar". */
  function alDictar(dictado: string) {
    const nuevo = unirDictado(leerVista().borradores[hilo] ?? '', dictado);
    vista.escribirBorrador(hilo, nuevo);
    anotarEscritura(hilo, nuevo);
  }

  return (
    <form
      className="redactor"
      onSubmit={(e) => {
        e.preventDefault();
        void enviar();
      }}
    >
      {(adjuntos.length > 0 || subiendo) && (
        <ul className="redactor__adjuntos" aria-label="Lo que vas a mandar">
          {adjuntos.map((a) => (
            <li key={a.id} className="redactor__adjunto">
              {a.mime.startsWith('image/') ? <Imagen src={a.url} alt={a.nombre} /> : <span className="redactor__adjunto-nombre">{a.nombre}</span>}
              <button type="button" onClick={() => quitarAdjunto(hilo, a.id)} aria-label={`Quitar ${a.nombre}`}>
                <IconoCerrar tamano={14} />
              </button>
            </li>
          ))}
          {subiendo && (
            <li className="redactor__subiendo" role="status">
              <RetratoHormiga clave={hilo} tamano={24} estado="trabajando" />
              {subiendo}
            </li>
          )}
        </ul>
      )}
      {problema && (
        <p className="redactor__problema" role="status">
          {problema}
        </p>
      )}
      <div className="redactor__fila">
        <button
          type="button"
          className="redactor__clip"
          onClick={() => entrada.current?.click()}
          disabled={!!subiendo}
          aria-label="Subir una foto, captura o archivo"
          title="Subir una foto, captura o archivo"
        >
          <IconoClip tamano={20} />
        </button>
        <input
          ref={entrada}
          type="file"
          hidden
          multiple
          accept="image/*,application/pdf,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt"
          onChange={(e) => {
            const archivos = Array.from(e.currentTarget.files ?? []);
            e.currentTarget.value = '';
            if (archivos.length) void subirArchivos(hilo, archivos);
          }}
        />
        <label className="solo-lector" htmlFor={`redactor-${hilo}`}>
          Escríbele a {nombre}
        </label>
        <textarea
          id={`redactor-${hilo}`}
          ref={campo}
          data-redactor={hilo}
          className="redactor__campo"
          rows={1}
          value={texto}
          placeholder={invitacion ?? `Escríbele a ${nombre}…`}
          onChange={(e) => {
            vista.escribirBorrador(hilo, e.target.value);
            anotarEscritura(hilo, e.target.value);
          }}
          onKeyDown={alTeclear}
          enterKeyHint="send"
        />
        <BotonMicrofono alDictar={alDictar} etiqueta={`Dictarle a ${nombre}`} className="redactor__microfono" />
        <button type="submit" className="redactor__mandar" disabled={!puedeMandar} aria-label="Mandar" title="Mandar">
          <IconoEnviar tamano={20} />
        </button>
      </div>
    </form>
  );
}
