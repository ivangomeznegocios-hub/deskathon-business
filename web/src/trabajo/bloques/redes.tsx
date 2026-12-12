/** Bloques de redes y publicidad: publicaciones en tira, calendario, guion y anuncio. */
import { useCallback, useRef, useState } from 'react';
import { BotonCopiar } from '../../ui/Copiar';
import { IconoAtras, IconoSiguiente } from '../../ui/iconos';
import { ImagenAmpliable } from './EnGrande';
import { prefiereQuieto } from '../../ui/medida';
import { IconoRed, redDeNombre } from '../../ui/Redes';
import { BotonGuardar, TituloBloque, type B } from './basicos';
import { textoDeGuion } from './texto';
import { anuncioDeGoogle } from '../reglas-ficha';

/* ───────────── Publicaciones en tira (la semana 1, compacta) ───────────── */

/**
 * Vuelta del dueño: "hazlo un poquito más compacto". Las publicaciones van en una tira que se desliza, cada una
 * chiquita (imagen, día, red) con "Copiar texto" y "Guardar imagen" a la mano; el texto completo, al tocar
 * "Ver texto".
 */
export function BloquePublicaciones({ b }: { b: B<'publicaciones'> }) {
  const pista = useRef<HTMLUListElement>(null);
  const total = b.publicaciones.length;
  const mover = (dir: 1 | -1) => {
    const caja = pista.current;
    if (!caja) return;
    const paso = (caja.firstElementChild as HTMLElement | null)?.offsetWidth ?? 180;
    caja.scrollBy({ left: dir * (paso + 10), behavior: prefiereQuieto() ? 'auto' : 'smooth' });
  };
  return (
    <section className="bloque bloque-publicaciones">
      <div className="tira__cabeza">
        <TituloBloque texto={b.titulo ?? (total === 7 ? 'Tus 7 publicaciones de la semana' : 'Tus publicaciones')} />
        {total > 2 && (
          <span className="tira__flechas">
            <button type="button" className="carrusel__flecha" onClick={() => mover(-1)} aria-label="Ver las anteriores">
              <IconoAtras tamano={18} />
            </button>
            <button type="button" className="carrusel__flecha" onClick={() => mover(1)} aria-label="Ver las siguientes">
              <IconoSiguiente tamano={18} />
            </button>
          </span>
        )}
      </div>
      <ul className="tira" ref={pista} tabIndex={0} aria-label={`${total} publicaciones: desliza para verlas todas`}>
        {b.publicaciones.map((p, i) => (
          <MiniPublicacion key={i} p={p} i={i} total={total} />
        ))}
      </ul>
    </section>
  );
}

function MiniPublicacion({ p, i, total }: { p: B<'publicaciones'>['publicaciones'][number]; i: number; total: number }) {
  const [verTexto, setVerTexto] = useState(false);
  const red = redDeNombre(p.red);
  return (
    <li className="tira__item" aria-label={`${i + 1} de ${total}: ${p.dia}`}>
      <article className="mini-pub">
        <div className={`mini-pub__imagen ${p.imagenUrl ? '' : 'mini-pub__imagen--vacia'}`}>
          {p.imagenUrl ? <ImagenAmpliable src={p.imagenUrl} alt={`Imagen de la publicación del ${p.dia.toLowerCase()}`} /> : <span aria-hidden="true">{red ? <IconoRed red={red} tamano={40} /> : null}</span>}
        </div>
        <p className="mini-pub__cuando">
          {red && <IconoRed red={red} tamano={16} />}
          <strong>{p.dia}</strong>
          {p.hora && <span>{p.hora}</span>}
        </p>
        <p className={`mini-pub__texto ${verTexto ? 'mini-pub__texto--todo' : ''}`}>{p.texto}</p>
        {verTexto && p.hashtags.length > 0 && <p className="mini-pub__hashtags">{p.hashtags.join(' ')}</p>}
        <button type="button" className="plegado__mas mini-pub__ver" aria-expanded={verTexto} onClick={() => setVerTexto((v) => !v)}>
          {verTexto ? 'Ver menos' : 'Ver texto'}
        </button>
        <div className="mini-pub__acciones">
          <BotonCopiar texto={[p.texto, p.hashtags.join(' ')].filter(Boolean).join('\n\n')} etiqueta="Copiar texto" descripcion={`Copiar el texto del ${p.dia.toLowerCase()}`} />
          {p.imagenUrl && <BotonGuardar url={p.imagenUrl} nombre={`publicacion-${i + 1}-${p.dia}`} etiqueta="Guardar imagen" descripcion={`Guardar la imagen del ${p.dia.toLowerCase()}`} />}
        </div>
      </article>
    </li>
  );
}

/* ───────────── Publicaciones en carrusel (una a la vez; ya no se usa en la ficha) ───────────── */

export function BloquePublicacionesCarrusel({ b }: { b: B<'publicaciones'> }) {
  const pista = useRef<HTMLUListElement>(null);
  const [elegida, setActual] = useState(0);
  const total = b.publicaciones.length;
  const actual = Math.max(0, Math.min(elegida, total - 1));

  const posicionDe = useCallback((i: number) => {
    const caja = pista.current;
    const item = caja?.children[i] as HTMLElement | undefined;
    if (!caja || !item) return 0;
    return item.offsetLeft - parseFloat(getComputedStyle(caja).paddingLeft || '0');
  }, []);

  function irA(i: number) {
    const caja = pista.current;
    if (!caja) return;
    const destino = Math.max(0, Math.min(total - 1, i));
    caja.scrollTo({ left: posicionDe(destino), behavior: prefiereQuieto() ? 'auto' : 'smooth' });
    setActual(destino);
  }

  function alDesplazar() {
    const caja = pista.current;
    if (!caja) return;
    let cerca = 0;
    let menor = Infinity;
    for (let i = 0; i < caja.children.length; i++) {
      const d = Math.abs(posicionDe(i) - caja.scrollLeft);
      if (d < menor) {
        menor = d;
        cerca = i;
      }
    }
    // Al final de la pista la última puede no alinearse: si ya no se puede avanzar, es la última.
    if (caja.scrollLeft + caja.clientWidth >= caja.scrollWidth - 4) cerca = total - 1;
    setActual(cerca);
  }

  return (
    <section className="bloque bloque-publicaciones">
      <TituloBloque texto={b.titulo} />
      <div className="carrusel" role="region" aria-roledescription="carrusel" aria-label={b.titulo ?? 'Tus publicaciones'}>
        <ul className="carrusel__pista" ref={pista} onScroll={alDesplazar} tabIndex={0} aria-label="Desliza para ver cada publicación">
          {b.publicaciones.map((p, i) => (
            <li className="carrusel__item" key={i} aria-roledescription="publicación" aria-label={`${i + 1} de ${total}: ${p.dia}`}>
              <article className="publicacion">
                <header className="publicacion__cabeza">
                  <span className="publicacion__red">{p.red}</span>
                  <span className="publicacion__cuando">
                    {p.dia}
                    {p.hora && ` · ${p.hora}`}
                  </span>
                </header>
                {p.imagenUrl && (
                  <div className={`publicacion__imagen publicacion__imagen--${p.formato ?? 'cuadrado'}`}>
                    <ImagenAmpliable src={p.imagenUrl} alt={`Imagen de la publicación del ${p.dia.toLowerCase()}`} />
                  </div>
                )}
                <p className="publicacion__texto">{p.texto}</p>
                {p.hashtags.length > 0 && <p className="publicacion__hashtags">{p.hashtags.join(' ')}</p>}
                <div className="publicacion__acciones">
                  <BotonCopiar
                    texto={[p.texto, p.hashtags.join(' ')].filter(Boolean).join('\n\n')}
                    etiqueta="Copiar texto"
                    descripcion={`Copiar el texto del ${p.dia.toLowerCase()}`}
                  />
                  {p.imagenUrl && (
                    <BotonGuardar url={p.imagenUrl} nombre={`publicacion-${i + 1}-${p.dia}`} etiqueta="Guardar imagen" descripcion={`Guardar la imagen del ${p.dia.toLowerCase()}`} />
                  )}
                </div>
              </article>
            </li>
          ))}
        </ul>
        {total > 1 && (
          <div className="carrusel__controles">
            <button type="button" className="carrusel__flecha" onClick={() => irA(actual - 1)} disabled={actual === 0} aria-label="Publicación anterior">
              <IconoAtras tamano={20} />
            </button>
            <span className="carrusel__cuenta" aria-live="polite">
              {actual + 1} de {total}
            </span>
            <button type="button" className="carrusel__flecha" onClick={() => irA(actual + 1)} disabled={actual >= total - 1} aria-label="Siguiente publicación">
              <IconoSiguiente tamano={20} />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

/* ───────────── Calendario de la semana ───────────── */

export function BloqueCalendario({ b }: { b: B<'calendario'> }) {
  return (
    <section className="bloque bloque-calendario">
      <TituloBloque texto={b.titulo} />
      <ol className="calendario">
        {b.dias.map((d, i) => (
          <li className="dia" key={i}>
            <span className="dia__nombre" aria-hidden="true">
              <span>{d.dia.slice(0, 3)}</span>
              {d.fecha && <span className="dia__fecha">{d.fecha}</span>}
            </span>
            <span className="dia__cuerpo">
              <span className="solo-lector">
                {d.dia}
                {d.fecha ? ` ${d.fecha}` : ''}:{' '}
              </span>
              <strong>{d.titulo}</strong>
              <span className="dia__detalle">
                {redDeNombre(d.red) && <IconoRed red={redDeNombre(d.red)} tamano={16} />}
                {d.red}
                {d.hora && ` · ${d.hora}`}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ───────────── Guion de video corto ───────────── */

export function BloqueGuion({ b }: { b: B<'guion'> }) {
  return (
    <section className="bloque bloque-guion">
      <div className="bloque__cabeza">
        <h4 className="bloque__titulo">
          {b.titulo}
          {b.duracion && (
            <>
              <span className="solo-lector">, dura </span>
              <span className="guion__duracion">{b.duracion}</span>
            </>
          )}
        </h4>
        <BotonCopiar texto={textoDeGuion(b)} etiqueta="Copiar guion" descripcion={`Copiar el guion ${b.titulo}`} />
      </div>
      <ol className="guion">
        {b.escenas.map((e, i) => (
          <li className="escena" key={i}>
            <span className="escena__momento">{e.momento}</span>
            <dl className="escena__cuerpo">
              <div>
                <dt>Se ve</dt>
                <dd>{e.seVe}</dd>
              </div>
              <div>
                <dt>Se dice</dt>
                <dd className="escena__dice">“{e.seDice}”</dd>
              </div>
            </dl>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ───────────── Anuncio ───────────── */

export function BloqueAnuncio({ b, negocio }: { b: B<'anuncio'>; negocio?: string | null }) {
  const nombre = negocio?.trim() || 'Tu negocio';
  // A4 · En Google el anuncio se ve como un resultado de búsqueda (CF 01:36): "Patrocinado", titular azul y texto
  // gris, sin imagen. Los de Facebook e Instagram siguen como publicación.
  const deGoogle = anuncioDeGoogle(b.plataforma);
  return (
    <section className="bloque bloque-anuncio">
      <h4 className="bloque__titulo">Así se vería en {b.plataforma}</h4>
      {deGoogle ? (
        <article className="anuncio anuncio--google" aria-label={`Vista del anuncio en ${b.plataforma}`}>
          <span className="anuncio-g__patrocinado">Patrocinado</span>
          <span className="anuncio-g__quien">
            <span className="anuncio-g__icono" aria-hidden="true">
              {Array.from(nombre)[0]?.toUpperCase()}
            </span>
            <span className="anuncio-g__nombre">{nombre}</span>
          </span>
          <strong className="anuncio-g__titular">{b.titular}</strong>
          <p className="anuncio-g__texto">{b.texto}</p>
          {b.boton && <span className="anuncio-g__liga">{b.boton}</span>}
        </article>
      ) : (
        <article className="anuncio" aria-label={`Vista del anuncio en ${b.plataforma}`}>
          <header className="anuncio__cabeza">
            <span className="anuncio__avatar" aria-hidden="true">
              {Array.from(nombre)[0]?.toUpperCase()}
            </span>
            <span className="anuncio__quien">
              <strong>{nombre}</strong>
              <span>Publicidad</span>
            </span>
          </header>
          <p className="anuncio__texto">{b.texto}</p>
          {b.imagenUrl && (
            <div className="anuncio__imagen">
              <ImagenAmpliable src={b.imagenUrl} alt={`Imagen del anuncio: ${b.titular}`} />
            </div>
          )}
          <div className="anuncio__pie">
            <strong className="anuncio__titular">{b.titular}</strong>
            {b.boton && <span className="anuncio__boton">{b.boton}</span>}
          </div>
        </article>
      )}
      {(b.publico || b.presupuesto) && (
        <dl className="anuncio__datos">
          {b.publico && (
            <div>
              <dt>A quién se lo mostramos</dt>
              <dd>{b.publico}</dd>
            </div>
          )}
          {b.presupuesto && (
            <div>
              <dt>Presupuesto sugerido</dt>
              <dd>{b.presupuesto}</dd>
            </div>
          )}
        </dl>
      )}
      <div className="bloque__acciones">
        <BotonCopiar texto={`${b.titular}\n\n${b.texto}`} etiqueta="Copiar textos" descripcion="Copiar el titular y el texto del anuncio" />
        {b.imagenUrl && !deGoogle && <BotonGuardar url={b.imagenUrl} nombre="anuncio" etiqueta="Guardar imagen" descripcion="Guardar la imagen del anuncio" />}
      </div>
    </section>
  );
}
