/**
 * CARRIL A2: este archivo es tuyo. Reemplázalo por la disposición real
 * (barra superior, hormiguero 55 % / trabajo 45 %, cajón en celular, dock y píldora guía).
 *
 * Lo que hay aquí es solo un cascarón para comprobar que el estado y el simulador funcionan.
 */
import { useEffect, useState } from 'react';
import { ELENCO, TEXTO_ESTADO_CAMARA, TEXTO_ESTADO_HORMIGA, TEXTO_SEMAFORO } from '../../shared/contrato';
import { ES_SIMULADO, acciones, useEstado, useSesion, vista } from './estado';
import { Hormiguero } from './hormiguero';

export function App() {
  const estado = useEstado();
  const sesion = useSesion();
  const [frase, setFrase] = useState('Vendo pasteles para bodas, se llama Dulce Lupita');

  useEffect(() => {
    void acciones.retomar();
  }, []);

  if (!estado) {
    return (
      <main style={{ maxWidth: 560, margin: '10vh auto', padding: 24 }}>
        <h1 style={{ fontFamily: 'var(--fuente-pixel)' }}>Vamos a ver cómo está tu negocio hoy</h1>
        <p>Cascarón provisional{ES_SIMULADO ? ' · modo simulado' : ''}.</p>
        <textarea value={frase} onChange={(e) => setFrase(e.target.value)} rows={3} style={{ width: '100%', padding: 12 }} />
        <button style={{ minHeight: 44, padding: '0 20px', marginTop: 12 }} disabled={sesion.fase === 'cargando'} onClick={() => void acciones.empezar(frase)}>
          Empezar
        </button>
        {sesion.error && <p role="alert">{sesion.error}</p>}
      </main>
    );
  }

  const ultimo = estado.mensajes.filter((m) => m.hilo === 'gerenta').at(-1);

  return (
    <main style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 55fr) minmax(0, 45fr)', height: '100%' }}>
      <Hormiguero />
      <section style={{ overflow: 'auto', padding: 16, background: 'var(--tarjeta)', fontSize: 14 }}>
        <h2 style={{ fontFamily: 'var(--fuente-pixel)', margin: 0 }}>
          {estado.negocio.nombre} · {estado.puntaje.ahora ?? '–'}/100 · {estado.negocio.etapa}
        </h2>
        {estado.guia && <p>💡 {estado.guia.texto}</p>}
        {ultimo && (
          <div style={{ border: '1px solid var(--borde)', borderRadius: 12, padding: 12 }}>
            <strong>{ultimo.autor === 'dueno' ? 'Tú' : 'Gerenta'}:</strong> {ultimo.texto}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
              {ultimo.tarjetas.map((t) => (
                <button key={t.activoId} onClick={() => void acciones.confirmarActivo(t.activoId, 'si')}>
                  Sí, es el mío: {t.titulo} ({t.estado})
                </button>
              ))}
              {ultimo.botones.map((b) => (
                <button key={b.valor} onClick={() => void acciones.enviarMensaje('gerenta', b.texto, { boton: b.valor })}>
                  {b.texto}
                </button>
              ))}
            </div>
          </div>
        )}
        {!vista || estado.negocio.etapa === 'platica' ? null : (
          <ul>
            {estado.hormigas
              .filter((h) => h.clave !== 'gerenta')
              .map((h) => (
                <li key={h.clave}>
                  <strong style={{ color: ELENCO[h.clave].color }}>{ELENCO[h.clave].nombre}</strong>:{' '}
                  {h.activada ? (h.estado ? TEXTO_ESTADO_HORMIGA[h.estado] : '') : (h.motivo ?? 'sin decidir')}
                  <ul>
                    {estado.camaras
                      .filter((c) => c.hormiga === h.clave)
                      .map((c) => {
                        const e = estado.entregables.find((x) => x.id === c.entregableId);
                        return (
                          <li key={c.id}>
                            {c.ordenAtaque ? `#${c.ordenAtaque} ` : ''}
                            {c.titulo} — {TEXTO_ESTADO_CAMARA[c.estado]}
                            {c.semaforo ? ` (${TEXTO_SEMAFORO[c.semaforo]})` : ''} {c.etiqueta ?? ''}
                            {e && c.estado === 'esperando_visto_bueno' && c.id === e.camaraId && (
                              <button onClick={() => void acciones.accionEntregable(e.id, { accion: 'me_gusta' })}>Me gusta ✓</button>
                            )}
                          </li>
                        );
                      })}
                  </ul>
                </li>
              ))}
          </ul>
        )}
      </section>
    </main>
  );
}
