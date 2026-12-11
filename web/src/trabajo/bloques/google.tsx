/** Bloques de Google: reseñas con su respuesta lista y el QR para pedir reseñas. */
import { plataforma } from '../../plataforma';
import { BotonCopiar } from '../../ui/Copiar';
import { urlCorta } from '../../ui/formato';
import { IconoEstrella, IconoExterno } from '../../ui/iconos';
import { Imagen } from '../../ui/Imagen';
import { BotonGuardar, TituloBloque, type B } from './basicos';

export function Estrellas({ n }: { n: number | null }) {
  if (n === null || !Number.isFinite(n)) return <span className="estrellas estrellas--sin">Sin estrellas</span>;
  const llenas = Math.max(0, Math.min(5, Math.round(n)));
  return (
    <span className="estrellas" role="img" aria-label={`${llenas} de 5 estrellas`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <IconoEstrella key={i} tamano={15} className={i <= llenas ? 'estrella--llena' : 'estrella--vacia'} />
      ))}
    </span>
  );
}

export function BloqueResenas({ b }: { b: B<'resenas'> }) {
  return (
    <section className="bloque bloque-resenas">
      <TituloBloque texto={b.titulo} />
      <ul className="resenas">
        {b.resenas.map((r, i) => (
          <li className="resena" key={i}>
            <div className="resena__cabeza">
              <span className="resena__avatar" aria-hidden="true">
                {Array.from(r.autor.trim())[0]?.toUpperCase() ?? '·'}
              </span>
              <span className="resena__quien">
                <strong>{r.autor}</strong>
                <span className="resena__meta">
                  <Estrellas n={r.estrellas} />
                  {r.fecha && <span>{r.fecha}</span>}
                </span>
              </span>
            </div>
            <blockquote className="resena__texto">“{r.texto}”</blockquote>
            <div className="resena__respuesta">
              <span className="resena__etiqueta">Tu respuesta, lista para pegar</span>
              <p>{r.respuesta}</p>
              <div className="bloque__acciones">
                <BotonCopiar texto={r.respuesta} etiqueta="Copiar respuesta" descripcion={`Copiar la respuesta para ${r.autor}`} />
                {r.fuenteUrl && (
                  <button type="button" className="boton boton--chico boton--fantasma" onClick={() => plataforma.abrirEnlace(r.fuenteUrl!)}>
                    Ver la reseña
                    <IconoExterno tamano={16} />
                  </button>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function BloqueQr({ b }: { b: B<'qr'> }) {
  return (
    <section className="bloque bloque-qr">
      <TituloBloque texto={b.titulo} />
      <div className="qr">
        <div className="qr__imagen">
          <Imagen src={b.imagenUrl} alt={`Código QR que lleva a ${urlCorta(b.destino)}`} perezosa={false} />
        </div>
        <div className="qr__textos">
          {b.mensaje && <p className="qr__mensaje">{b.mensaje}</p>}
          <p className="qr__destino">
            Al escanearlo, abre:{' '}
            <button type="button" className="enlace-en-texto" onClick={() => plataforma.abrirEnlace(b.destino)}>
              {urlCorta(b.destino, 36)}
            </button>
          </p>
        </div>
      </div>
      <div className="bloque__acciones">
        <BotonGuardar url={b.imagenUrl} nombre={b.titulo ?? 'codigo-qr'} etiqueta="Descargar QR" descripcion="Descargar tu código QR" />
        {b.mensaje && <BotonCopiar texto={b.mensaje} etiqueta="Copiar mensaje" descripcion="Copiar el mensaje que va con el QR" />}
      </div>
    </section>
  );
}
