/**
 * Botón "Copiar" que pasa por la plataforma (en el panel de Deska el portapapeles va con permiso).
 * Si no se puede copiar, deja el texto seleccionado a la vista para copiarlo a mano.
 */
import { useEffect, useRef, useState } from 'react';
import { plataforma } from '../plataforma';
import { IconoCopiar, IconoPalomita } from './iconos';

interface Props {
  texto: string;
  /** Texto del botón. */
  etiqueta?: string;
  /** Para lectores de pantalla: "Copiar el eslogan". */
  descripcion?: string;
  className?: string;
  chico?: boolean;
}

export function BotonCopiar({ texto, etiqueta = 'Copiar', descripcion, className = '', chico = true }: Props) {
  const [estado, setEstado] = useState<'listo' | 'copiado' | 'manual'>('listo');
  const campo = useRef<HTMLTextAreaElement>(null);
  const reloj = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (reloj.current) clearTimeout(reloj.current);
  }, []);

  useEffect(() => {
    if (estado === 'manual') campo.current?.select();
  }, [estado]);

  async function copiar() {
    const ok = await plataforma.copiar(texto);
    setEstado(ok ? 'copiado' : 'manual');
    if (ok) {
      if (reloj.current) clearTimeout(reloj.current);
      reloj.current = setTimeout(() => setEstado('listo'), 2200);
    }
  }

  return (
    <>
      <button
        type="button"
        className={`boton ${chico ? 'boton--chico' : ''} boton--suave boton-copiar ${estado === 'copiado' ? 'boton-copiar--hecho' : ''} ${className}`}
        onClick={copiar}
        aria-label={estado === 'copiado' ? 'Copiado' : descripcion}
      >
        {estado === 'copiado' ? <IconoPalomita tamano={16} /> : <IconoCopiar tamano={16} />}
        <span aria-live="polite">{estado === 'copiado' ? 'Copiado' : etiqueta}</span>
      </button>
      {estado === 'manual' && (
        <span className="copiar-manual">
          <span className="copiar-manual__nota">Aquí no pude copiarlo solo. Selecciónalo y cópialo:</span>
          <textarea ref={campo} readOnly value={texto} rows={Math.min(6, Math.max(2, Math.ceil(texto.length / 40)))} onFocus={(e) => e.currentTarget.select()} />
        </span>
      )}
    </>
  );
}
