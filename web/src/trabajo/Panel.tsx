/**
 * Armazón de cada espacio de trabajo: cabeza fija, cuerpo con su propio scroll y pie opcional
 * (el redactor de la plática). Igual en la columna del 45 % y dentro del cajón del celular.
 */
import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { ELENCO, type ClaveHormiga, type EstadoHormiga } from '../../../shared/contrato';
import { RetratoHormiga } from '../hormiguero';
import { tonoDeTexto } from '../ui/color';
import { IconoAtras, IconoCerrar } from '../ui/iconos';

interface PropsPanel {
  etiqueta: string;
  cabeza: ReactNode;
  children: ReactNode;
  pie?: ReactNode;
  /** Cambia cuando cambia lo que se muestra: el cuerpo vuelve arriba (salvo pláticas). */
  clave: string;
  /** Color de acento (la hormiguita). */
  color?: string;
  /** Abre pegado al final (pláticas). */
  alFinal?: boolean;
}

export function Panel({ etiqueta, cabeza, children, pie, clave, color, alFinal = false }: PropsPanel) {
  const cuerpo = useRef<HTMLDivElement>(null);

  // Cada vez que cambia lo que se muestra: arriba (fichas) o hasta abajo (pláticas).
  useLayoutEffect(() => {
    const caja = cuerpo.current;
    if (caja) caja.scrollTop = alFinal ? caja.scrollHeight : 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);

  return (
    <section className="panel" aria-label={etiqueta} style={color ? ({ '--color-hormiga': color } as CSSProperties) : undefined}>
      <div className="panel__cabeza" tabIndex={-1}>
        {cabeza}
      </div>
      <div className="panel__cuerpo" ref={cuerpo}>
        <div className="panel__contenido" key={clave}>
          {children}
        </div>
      </div>
      {pie && <div className="panel__pie">{pie}</div>}
    </section>
  );
}

interface PropsCabeza {
  clave: ClaveHormiga;
  titulo: string;
  subtitulo?: ReactNode;
  insignia?: ReactNode;
  /** "← Marca" para volver al espacio de la hormiguita. */
  atras?: { texto: string; alTocar: () => void } | null;
  /** ✕ para cerrar (en celular baja el cajón). */
  alCerrar?: (() => void) | null;
  textoCerrar?: string;
  /** El retrato se anima con lo que pasa ahí: trabajando, te necesita, algo listo para ver o terminó. */
  estadoRetrato?: EstadoHormiga | null;
}

export function CabezaPanel({ clave, titulo, subtitulo, insignia, atras, alCerrar, textoCerrar = 'Cerrar', estadoRetrato = null }: PropsCabeza) {
  const nombre = ELENCO[clave].nombre.trim().toLowerCase();
  // Marca, Visibilidad y Publicidad se llaman igual que su área: el nombre no se repite arriba del título.
  const conNombre = nombre !== titulo.trim().toLowerCase();
  // Y si el nombre ya va arriba del título, el botón de regreso es solo la flecha ("Volver a …" para lectores).
  const regresoConTexto = !!atras && !(conNombre && atras.texto.trim().toLowerCase() === nombre);
  return (
    <div className="cabeza">
      {atras && (
        <button type="button" className={`cabeza__atras ${regresoConTexto ? '' : 'cabeza__atras--solo'}`} onClick={atras.alTocar} aria-label={`Volver a ${atras.texto}`}>
          <IconoAtras tamano={18} />
          {regresoConTexto && <span className="cabeza__atras-texto">{atras.texto}</span>}
        </button>
      )}
      <span className="cabeza__retrato" aria-hidden="true">
        <RetratoHormiga clave={clave} tamano={40} estado={estadoRetrato} etiqueta="" />
      </span>
      <div className="cabeza__textos">
        {conNombre && (
          <span className="cabeza__hormiga" style={{ color: tonoDeTexto(ELENCO[clave].color) }}>
            {ELENCO[clave].nombre}
          </span>
        )}
        <h2 className="cabeza__titulo">{titulo}</h2>
        {subtitulo && <div className="cabeza__subtitulo">{subtitulo}</div>}
      </div>
      {insignia && <div className="cabeza__insignia">{insignia}</div>}
      {alCerrar && (
        <button type="button" className="cabeza__cerrar" onClick={alCerrar} aria-label={textoCerrar} title={textoCerrar}>
          <IconoCerrar tamano={20} />
        </button>
      )}
    </div>
  );
}
