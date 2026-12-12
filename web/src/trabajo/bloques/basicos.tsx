/** Bloques sencillos: texto, aviso, imagen, galería, enlace y archivo. */
import { useEffect, useRef, useState } from 'react';
import type { BloqueVista } from '../../../../shared/contrato';
import { urlPropia } from '../../estado';
import { plataforma } from '../../plataforma';
import { BotonCopiar } from '../../ui/Copiar';
import { pesoLegible, urlCorta } from '../../ui/formato';
import { IconoArchivo, IconoDescargar, IconoEnlace, IconoEscudo, IconoExterno, IconoFoco, IconoPalomita } from '../../ui/iconos';
import { guardarDesdeUrl } from '../descargas';
import { ImagenAmpliable } from './EnGrande';

export type B<T extends BloqueVista['tipo']> = Extract<BloqueVista, { tipo: T }>;

export function TituloBloque({ texto }: { texto?: string | null }) {
  return texto ? <h4 className="bloque__titulo">{texto}</h4> : null;
}

/** Párrafos separados por una línea en blanco; los saltos sencillos se respetan. */
export function Parrafos({ texto, className }: { texto: string; className?: string }) {
  const partes = texto
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  return (
    <>
      {partes.map((p, i) => (
        <p key={i} className={className}>
          {p}
        </p>
      ))}
    </>
  );
}

/** Botón que baja algo propio (imagen, QR, archivo) y lo guarda con la plataforma. */
export function BotonGuardar({ url, nombre, etiqueta = 'Descargar', descripcion }: { url: string; nombre: string; etiqueta?: string; descripcion?: string }) {
  const [estado, setEstado] = useState<'listo' | 'guardando' | 'hecho' | 'fallo'>('listo');
  const reloj = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (reloj.current) clearTimeout(reloj.current);
  }, []);

  async function guardar() {
    setEstado('guardando');
    const ok = await guardarDesdeUrl(url, nombre);
    setEstado(ok ? 'hecho' : 'fallo');
    if (reloj.current) clearTimeout(reloj.current);
    reloj.current = setTimeout(() => setEstado('listo'), ok ? 2600 : 6000);
  }

  return (
    <>
      <button type="button" className="boton boton--chico boton--suave" onClick={guardar} disabled={estado === 'guardando'} aria-label={descripcion}>
        {estado === 'hecho' ? <IconoPalomita tamano={16} /> : <IconoDescargar tamano={16} />}
        <span aria-live="polite">{estado === 'guardando' ? 'Guardando…' : estado === 'hecho' ? 'Guardado' : etiqueta}</span>
      </button>
      {estado === 'fallo' && <span className="nota-suave nota-suave--linea">No se pudo guardar esta vez. Inténtalo otra vez en un momento.</span>}
    </>
  );
}

export function BloqueTexto({ b }: { b: B<'texto'> }) {
  return (
    <section className="bloque bloque-texto">
      <TituloBloque texto={b.titulo} />
      <div className="bloque-texto__cuerpo">
        <Parrafos texto={b.texto} />
      </div>
      {b.copiable && (
        <div className="bloque__acciones">
          <BotonCopiar texto={b.texto} descripcion={b.titulo ? `Copiar ${b.titulo.toLowerCase()}` : 'Copiar el texto'} />
        </div>
      )}
    </section>
  );
}

const ICONO_AVISO = { info: IconoFoco, riesgo: IconoEscudo, bien: IconoPalomita } as const;

export function BloqueAviso({ b }: { b: B<'aviso'> }) {
  const Icono = ICONO_AVISO[b.tono] ?? IconoFoco;
  return (
    <div className={`bloque aviso-bloque aviso-bloque--${b.tono}`} role="note">
      <span className="aviso-bloque__icono" aria-hidden="true">
        <Icono tamano={20} />
      </span>
      <p>{b.texto}</p>
    </div>
  );
}

export function BloqueImagen({ b }: { b: B<'imagen'> }) {
  return (
    <figure className="bloque bloque-imagen">
      <TituloBloque texto={b.titulo} />
      <div className={`lienzo-imagen lienzo-imagen--${b.fondo ?? 'claro'}`}>
        {/* A4 · Se toca para verla en grande (las que traen letras se leen mejor así). */}
        <ImagenAmpliable src={b.url} alt={b.alt} />
      </div>
    </figure>
  );
}

export function BloqueGaleria({ b }: { b: B<'galeria'> }) {
  return (
    <section className="bloque bloque-galeria">
      <TituloBloque texto={b.titulo} />
      <ul className={`galeria galeria--${Math.min(b.imagenes.length, 3)}`}>
        {b.imagenes.map((img, i) => (
          <li key={i}>
            <figure className="galeria__item">
              <div className={`lienzo-imagen lienzo-imagen--${img.fondo ?? 'claro'}`}>
                <ImagenAmpliable src={img.url} alt={img.alt} />
              </div>
              {img.pie && <figcaption>{img.pie}</figcaption>}
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function BloqueEnlace({ b }: { b: B<'enlace'> }) {
  const externo = /^https?:\/\//i.test(b.url);
  return (
    <div className="bloque bloque-enlace">
      <button type="button" className="tarjeta-enlace" onClick={() => plataforma.abrirEnlace(urlPropia(b.url))}>
        <span className="tarjeta-enlace__icono" aria-hidden="true">
          <IconoEnlace tamano={20} />
        </span>
        <span className="tarjeta-enlace__textos">
          <strong>{b.texto}</strong>
          {externo && <span>{urlCorta(b.url)}</span>}
        </span>
        <IconoExterno tamano={18} />
      </button>
    </div>
  );
}

/** "PDF", "Imagen", "Documento"… sin extensiones raras. */
export function tipoDeArchivo(mime: string, nombre: string): string {
  const m = mime.toLowerCase();
  const n = nombre.toLowerCase();
  if (m.includes('pdf') || n.endsWith('.pdf')) return 'PDF';
  if (m.startsWith('image/')) return 'Imagen';
  if (m.includes('zip') || n.endsWith('.zip')) return 'Carpeta comprimida';
  if (m.includes('sheet') || m.includes('excel') || m.includes('csv') || /\.(xlsx?|csv)$/.test(n)) return 'Hoja de cálculo';
  if (m.includes('word') || m.includes('document') || /\.(docx?|odt)$/.test(n)) return 'Documento';
  if (m.includes('presentation') || /\.(pptx?|key)$/.test(n)) return 'Presentación';
  if (m.startsWith('text/')) return 'Texto';
  if (m.startsWith('video/')) return 'Video';
  if (m.startsWith('font/') || /\.(ttf|otf|woff2?)$/.test(n)) return 'Tipografía';
  return 'Archivo';
}

const esImagen = (url: string) => /^data:image\//i.test(url) || /\.(png|jpe?g|webp|gif|svg)(?:[?#]|$)/i.test(url);

export function BloqueArchivo({ b }: { b: B<'archivo'> }) {
  const vista = b.vistaUrl && esImagen(b.vistaUrl) ? b.vistaUrl : null;
  const tipo = tipoDeArchivo(b.archivo.mime, b.archivo.nombre);
  const peso = pesoLegible(b.archivo.peso);
  return (
    <section className="bloque bloque-archivo">
      <TituloBloque texto={b.titulo} />
      <div className="archivo">
        {vista ? (
          <span className="archivo__vista">
            <ImagenAmpliable src={vista} alt={`Vista de ${b.archivo.nombre}`} />
          </span>
        ) : (
          <span className="archivo__icono" aria-hidden="true">
            <IconoArchivo tamano={26} />
          </span>
        )}
        <span className="archivo__textos">
          <strong>{b.archivo.nombre}</strong>
          <span>{[tipo, peso].filter(Boolean).join(' · ')}</span>
        </span>
      </div>
      <div className="bloque__acciones">
        <BotonGuardar url={b.archivo.url} nombre={b.archivo.nombre} descripcion={`Descargar ${b.archivo.nombre}`} />
        {b.vistaUrl && !vista && (
          <button type="button" className="boton boton--chico boton--fantasma" onClick={() => plataforma.abrirEnlace(urlPropia(b.vistaUrl))}>
            Verlo
            <IconoExterno tamano={16} />
          </button>
        )}
      </div>
    </section>
  );
}
