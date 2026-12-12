/** Bloques de marca: opciones para elegir, paleta copiable y tipografías. */
import { useEffect, useState, type CSSProperties } from 'react';
import { urlPropia } from '../../estado';
import { BotonCopiar } from '../../ui/Copiar';
import { hexLegible, textoSobre } from '../../ui/color';
import { IconoFoto, IconoPalomita } from '../../ui/iconos';
import { Imagen } from '../../ui/Imagen';
import { TituloBloque, type B } from './basicos';

interface PropsOpciones {
  b: B<'opciones'>;
  /** Sin esto las opciones se ven, pero no se eligen. */
  alElegir?: (opcion: string) => void;
  /** Mientras se rehace con lo que eligió. */
  ocupado?: boolean;
}

/** Ids de las opciones de estilo de imagen (D5 en la página; CF en la semana 1 y los anuncios). */
const ES_ESTILO = /(^|_)(fotos|ilustraciones|colores)$/;

export function BloqueOpciones({ b, alElegir, ocupado = false }: PropsOpciones) {
  const [tocada, setTocada] = useState<string | null>(null);
  useEffect(() => setTocada(null), [b.elegida]);
  const elegida = tocada ?? b.elegida;
  const puedeElegir = !!alElegir && !ocupado;

  // Opciones de estilo (§5: "con fotos reales / con ilustraciones / solo mis colores", ids `estilo_*` de CF y D5):
  // no son una decisión pendiente sino un cambio, así que van chicas, lado a lado, con la elegida resaltada. Las
  // demás (p. ej. tres logos) siguen grandes, una debajo de otra, con su descripción.
  const deEstilo = b.opciones.length >= 2 && b.opciones.length <= 4 && b.opciones.every((o) => ES_ESTILO.test(o.id));
  if (deEstilo) {
    const tocadaAhora = tocada && tocada !== b.elegida ? b.opciones.find((o) => o.id === tocada) : null;
    return (
      <section className="bloque bloque-opciones bloque-opciones--estilos">
        <h4 className="bloque__titulo">{b.pregunta}</h4>
        <ul className="estilos" style={{ '--n': b.opciones.length } as CSSProperties}>
          {b.opciones.map((o) => {
            const es = elegida === o.id;
            return (
              <li key={o.id}>
                <button
                  type="button"
                  className={`estilo ${es ? 'estilo--elegida' : ''}`}
                  aria-pressed={es}
                  aria-label={`${o.titulo}${es ? ' (así está ahora)' : ''}${o.descripcion ? `. ${o.descripcion}` : ''}`}
                  disabled={!puedeElegir && !es}
                  onClick={() => {
                    if (!puedeElegir || es) return;
                    setTocada(o.id);
                    alElegir?.(o.id);
                  }}
                >
                  <span className="estilo__imagen">
                    {o.imagenUrl ? (
                      <Imagen src={o.imagenUrl} alt="" />
                    ) : (
                      <span className="estilo__vacia">
                        <IconoFoto tamano={26} />
                        {o.descripcion && <span>{o.descripcion}</span>}
                      </span>
                    )}
                    {es && (
                      <span className="estilo__palomita" aria-hidden="true">
                        <IconoPalomita tamano={15} />
                      </span>
                    )}
                  </span>
                  <span className="estilo__titulo">{o.titulo}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {tocadaAhora && <p className="bloque__ayuda" role="status">Va: la rehago «{tocadaAhora.titulo.toLowerCase()}».</p>}
      </section>
    );
  }

  return (
    <section className="bloque bloque-opciones">
      <h4 className="bloque__titulo">{b.pregunta}</h4>
      {puedeElegir && b.elegida === null && <p className="bloque__ayuda">Toca la que más te guste y la dejamos lista.</p>}
      <ul className="opciones">
        {b.opciones.map((o) => {
          const es = elegida === o.id;
          return (
            <li key={o.id}>
              <button
                type="button"
                className={`opcion ${es ? 'opcion--elegida' : ''}`}
                aria-pressed={es}
                disabled={!puedeElegir && !es}
                onClick={() => {
                  if (!puedeElegir || es) return;
                  setTocada(o.id);
                  alElegir?.(o.id);
                }}
              >
                {o.imagenUrl && (
                  <span className="opcion__imagen">
                    <Imagen src={o.imagenUrl} alt="" />
                  </span>
                )}
                <span className="opcion__pie">
                  <span className="opcion__textos">
                    <strong>{o.titulo}</strong>
                    {o.descripcion && <span>{o.descripcion}</span>}
                  </span>
                  <span className={`opcion__estado ${es ? 'opcion__estado--si' : ''}`}>
                    {es ? (
                      <>
                        <IconoPalomita tamano={16} />
                        Elegida
                      </>
                    ) : (
                      'Elegir esta'
                    )}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function BloquePaleta({ b }: { b: B<'paleta'> }) {
  const todo = b.colores.map((c) => `${c.nombre}: ${hexLegible(c.hex)}`).join('\n');
  return (
    <section className="bloque bloque-paleta">
      <div className="bloque__cabeza">
        <TituloBloque texto={b.titulo} />
        {b.colores.length > 1 && <BotonCopiar texto={todo} etiqueta="Copiar todo" descripcion="Copiar toda la paleta con sus códigos" />}
      </div>
      <div className="paleta__tira" aria-hidden="true">
        {b.colores.map((c, i) => (
          <span key={i} style={{ background: c.hex }} />
        ))}
      </div>
      <ul className="paleta">
        {b.colores.map((c, i) => (
          <li className="color" key={i}>
            <span className="color__muestra" style={{ background: c.hex, color: textoSobre(c.hex) }} aria-hidden="true">
              Aa
            </span>
            <span className="color__textos">
              <strong>{c.nombre}</strong>
              {c.uso && <span>{c.uso}</span>}
            </span>
            <BotonCopiar texto={hexLegible(c.hex)} etiqueta={hexLegible(c.hex)} descripcion={`Copiar el código del color ${c.nombre}: ${hexLegible(c.hex)}`} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Familia de respaldo parecida si la tipografía no está en este equipo. */
export function familiaCss(familia: string): string {
  const f = familia.toLowerCase();
  const generica = /mono|code|courier/.test(f)
    ? 'ui-monospace, monospace'
    : /script|pacifico|dancing|vibes|satisfy|lobster|caveat|sacramento|allura|parisienne|cursive|handwriting/.test(f)
      ? 'cursive'
      : /serif|playfair|lora|merriweather|garamond|bodoni|didot|baskerville|cormorant|crimson|abril|prata|cinzel|libre caslon|dm serif|fraunces/.test(f) &&
          !/sans/.test(f)
        ? 'Georgia, "Times New Roman", serif'
        : 'var(--fuente)';
  return `"${familia.replace(/"/g, '')}", ${generica}`;
}

const cargadas = new Set<string>();

/** Si la constructora mandó el archivo de la tipografía, se usa para la muestra. */
function useTipografia(familia: string, archivoUrl?: string) {
  useEffect(() => {
    if (!archivoUrl || cargadas.has(`${familia}|${archivoUrl}`) || typeof FontFace === 'undefined') return;
    cargadas.add(`${familia}|${archivoUrl}`);
    try {
      const fuente = new FontFace(familia.replace(/"/g, ''), `url(${JSON.stringify(urlPropia(archivoUrl))})`);
      fuente
        .load()
        .then((lista) => document.fonts.add(lista))
        .catch(() => cargadas.delete(`${familia}|${archivoUrl}`));
    } catch {
      cargadas.delete(`${familia}|${archivoUrl}`);
    }
  }, [familia, archivoUrl]);
}

function Fuente({ f }: { f: B<'tipografias'>['fuentes'][number] }) {
  useTipografia(f.familia, f.archivoUrl);
  return (
    <li className="fuente">
      <span className="fuente__rol">{f.rol}</span>
      <p className="fuente__muestra" style={{ fontFamily: familiaCss(f.familia) } as CSSProperties}>
        {f.muestra}
      </p>
      <span className="fuente__pie">
        <span className="fuente__familia">{f.familia}</span>
        <BotonCopiar texto={f.familia} etiqueta="Copiar nombre" descripcion={`Copiar el nombre de la tipografía ${f.familia}`} />
      </span>
    </li>
  );
}

export function BloqueTipografias({ b }: { b: B<'tipografias'> }) {
  return (
    <section className="bloque bloque-tipografias">
      <TituloBloque texto={b.titulo} />
      <ul className="fuentes">
        {b.fuentes.map((f, i) => (
          <Fuente f={f} key={i} />
        ))}
      </ul>
    </section>
  );
}
