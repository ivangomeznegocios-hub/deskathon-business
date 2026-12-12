/** Bloques en lista: campos copiables, pasos y tablas. */
import { plataforma } from '../../plataforma';
import { BotonCopiar } from '../../ui/Copiar';
import { IconoExterno } from '../../ui/iconos';
import { IconoRed, type Red } from '../../ui/Redes';
import { redDeEtiqueta, redesDeCelda } from './redesCelda';
import { campoCorto, tablaDeDatos } from '../reglas-ficha';
import { TituloBloque, type B } from './basicos';
import { tablaConTabuladores } from './texto';

function ConIconos({ texto, redes }: { texto: string; redes: Red[] }) {
  if (redes.length === 0) return <>{texto}</>;
  return (
    <span className="con-red">
      {redes.map((r) => (
        <IconoRed key={r} red={r} tamano={18} />
      ))}
      <span>{texto}</span>
    </span>
  );
}

export function BloqueCampos({ b }: { b: B<'campos'> }) {
  const copiables = b.campos.filter((c) => c.copiable);
  const todo = copiables.map((c) => `${c.etiqueta}:\n${c.valor}`).join('\n\n');
  return (
    <section className="bloque bloque-campos">
      <div className="bloque__cabeza">
        <TituloBloque texto={b.titulo} />
        {copiables.length > 1 && <BotonCopiar texto={todo} etiqueta="Copiar todo" descripcion={`Copiar todo${b.titulo ? `: ${b.titulo.toLowerCase()}` : ''}`} />}
      </div>
      <dl className="campos">
        {b.campos.map((c, i) => (
          <div className={`campo-dato ${c.copiable ? '' : 'campo-dato--nota'} ${c.copiable && campoCorto(c.valor) ? 'campo-dato--corto' : ''}`} key={i}>
            <dt>
              <ConIconos texto={c.etiqueta} redes={redDeEtiqueta(c.etiqueta)} />
            </dt>
            <dd>
              <p className="campo-dato__valor">{c.valor}</p>
              {c.copiable && (
                <span className="campo-dato__copiar">
                  <BotonCopiar texto={c.valor} descripcion={`Copiar ${c.etiqueta.toLowerCase()}`} />
                </span>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function BloquePasos({ b }: { b: B<'pasos'> }) {
  return (
    <section className="bloque bloque-pasos">
      <TituloBloque texto={b.titulo} />
      <ol className="pasos">
        {b.pasos.map((p, i) => (
          <li className="paso" key={i}>
            <span className="paso__numero" aria-hidden="true">
              {i + 1}
            </span>
            <div className="paso__cuerpo">
              <strong className="paso__titulo">{p.titulo}</strong>
              {p.detalle && <p className="paso__detalle">{p.detalle}</p>}
              {p.enlace && (
                <button type="button" className="boton boton--chico boton--suave paso__enlace" onClick={() => plataforma.abrirEnlace(p.enlace!.url)}>
                  {p.enlace.texto}
                  <IconoExterno tamano={16} />
                </button>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/**
 * Tabla real cuando cabe; en anchos chicos cada fila se vuelve una tarjeta (consulta de contenedor en
 * bloques.css) y cada dato lleva el nombre de su columna.
 */
export function BloqueTabla({ b }: { b: B<'tabla'> }) {
  // A4 · Datos cortos (números, "Sí", "En camino"): apilados en tarjetas van en rejilla, no uno debajo de otro
  // (el marcador de la competencia medía casi 2000 px de alto en celular).
  const datos = tablaDeDatos(b.columnas, b.filas);
  return (
    <section className={`bloque bloque-tabla ${b.columnas.length >= 3 ? 'bloque-tabla--ancha' : 'bloque-tabla--angosta'} ${datos ? 'bloque-tabla--datos' : ''}`}>
      <div className="bloque__cabeza">
        <TituloBloque texto={b.titulo} />
        <BotonCopiar
          texto={tablaConTabuladores(b.columnas, b.filas)}
          etiqueta="Copiar tabla"
          descripcion={`Copiar la tabla${b.titulo ? ` ${b.titulo.toLowerCase()}` : ''} para pegarla en una hoja de cálculo`}
        />
      </div>
      <div className="tabla-caja">
        {/* Los roles explícitos conservan la tabla para lectores de pantalla cuando se apila en tarjetas. */}
        <table className="tabla" role="table">
          {b.titulo && <caption className="solo-lector">{b.titulo}</caption>}
          <thead role="rowgroup">
            <tr role="row">
              {b.columnas.map((c, i) => (
                <th scope="col" role="columnheader" key={i}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody role="rowgroup">
            {b.filas.map((fila, i) => (
              <tr role="row" key={i}>
                {fila.map((celda, j) =>
                  j === 0 ? (
                    <th scope="row" role="rowheader" key={j} data-columna={b.columnas[0] ?? ''}>
                      <ConIconos texto={celda} redes={redesDeCelda(celda)} />
                    </th>
                  ) : (
                    <td role="cell" key={j} data-columna={b.columnas[j] ?? ''}>
                      <ConIconos texto={celda} redes={redesDeCelda(celda)} />
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
