/**
 * RECORRIDO contra un servidor que ya está corriendo (tu máquina o producción). Hace de "dueño": contesta
 * a la Gerenta, confirma lo que es suyo, y (si se lo pides) aprueba y publica. Imprime cada cosa que pasa.
 *
 *   npx tsx pruebas/recorrido.ts                                   servidor local, negocio de ejemplo
 *   npx tsx pruebas/recorrido.ts --base=https://… --frase="Vendo guitarras, se llama Trastes" --enlaces=instagram.com/trastes
 *   --aprobar        aprueba cada solución y publica la landing        --minutos=12   tope de espera
 *   --callado        no imprime cada evento, solo el cierre
 *   --confirmar=si|no   qué contesta a "¿es tu negocio?" sobre lo que la Gerenta ENCONTRÓ en internet. Sin la
 *                    bandera: "sí" con la IA simulada y "no, es otro" con la IA de verdad, porque ahí lo que
 *                    encuentra son cuentas reales de otros negocios que se llaman igual que el de ejemplo.
 *   --encargo[="Hazme un volante para el 10 de mayo"]   al llegar al resumen, le pide eso al primer "Trabajo
 *                    personalizado" que aparezca y espera a que su solución quede lista (prueba el encargo).
 *
 * Protocolo de la vuelta del dueño (acuerdo A): la Gerenta enseña UNA lista; este dueño contesta sus renglones
 * —lo que viene `marcada` (leído en SU página) es "sí"; lo encontrado buscando, según --confirmar— y toca
 * "Continuar", todo en una llamada (`POST /api/negocios/:id/lista`, como la interfaz). Las tareas que le dejan las
 * deja "para después" (no hizo nada de verdad) y las presentaciones se contestan como cualquier pregunta.
 *
 * Sale con código 0 si llegó al resumen; 1 si se quedó en el camino.
 */
import type { EstadoNegocio, Evento, MensajeVisible } from '../shared/contrato';

const arg = (nombre: string, porDefecto = ''): string => {
  const hallado = process.argv.find((a) => a.startsWith(`--${nombre}=`));
  return hallado ? hallado.slice(nombre.length + 3) : porDefecto;
};
const bandera = (nombre: string) => process.argv.includes(`--${nombre}`);

const BASE = arg('base', `http://127.0.0.1:${process.env.PUERTO_API ?? 8787}`).replace(/\/$/, '');
const FRASE = arg('frase', 'Vendo pasteles para bodas, se llama Dulce Lupita');
const ENLACES = arg('enlaces').split(',').map((e) => e.trim()).filter(Boolean);
const APROBAR = bandera('aprobar');
const CALLADO = bandera('callado');
const CONFIRMAR = arg('confirmar');
const TOPE_MS = Number(arg('minutos', '12')) * 60_000;
const ENCARGO = bandera('encargo') ? 'Hazme un volante para el 10 de mayo' : arg('encargo');

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));
const inicio = Date.now();
const reloj = () => `${String(Math.floor((Date.now() - inicio) / 1000)).padStart(4, ' ')}s`;
const decir = (texto: string) => console.log(`${reloj()}  ${texto}`);

async function pedir<T>(ruta: string, cuerpo?: unknown): Promise<T> {
  for (let intento = 1; ; intento++) {
    try {
      const r = await fetch(`${BASE}${ruta}`, cuerpo === undefined ? undefined : { method: 'POST', headers: { 'content-type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(cuerpo) });
      const texto = await r.text();
      if (r.status >= 500 && intento < 4) throw new Error(`${r.status}`);
      if (!r.ok) return Promise.reject(new ErrorDeRespuesta(`${ruta} → ${r.status} ${texto.slice(0, 300)}`));
      return JSON.parse(texto) as T;
    } catch (e) {
      // Un corte de red o un servidor ocupado no tumba el recorrido: se reintenta con calma.
      if (e instanceof ErrorDeRespuesta || intento >= 4) throw e;
      await esperar(1500 * intento);
    }
  }
}

class ErrorDeRespuesta extends Error {}

function contar(e: Evento): string | null {
  const d = e.datos as any;
  switch (e.tipo) {
    case 'mensaje.guardado': {
      const m = d as MensajeVisible;
      const marcadas = m.tarjetas.filter((t) => t.marcada).length;
      const extras = [
        m.presentacion ? '(PRESENTACIÓN)' : '',
        m.botones.length ? `[${m.botones.map((b) => b.texto).join(' | ')}]` : '',
        m.tarjetas.length ? `(lista de ${m.tarjetas.length}${marcadas ? `, ${marcadas} ya marcada/s` : ''}: ${m.tarjetas.map((t) => `${t.dato ?? t.tipo}=${t.estado}`).join(' ')})` : '',
        m.pide ? '(pide algo)' : '',
        m.adjuntos.length ? `(${m.adjuntos.length} adjunto/s)` : '',
        m.boton ? `{${m.boton}}` : '',
      ]
        .filter(Boolean)
        .join(' ');
      return `${m.autor === 'dueno' ? 'DUEÑO' : m.hilo.toUpperCase()} → ${m.texto.replace(/\s+/g, ' ').slice(0, 220)} ${extras}`;
    }
    case 'tarea.guardada':
      return `TAREA ${d.hormiga}: ${d.titulo} → ${d.estado}${d.respuesta ? ` (${d.respuesta})` : ''}`;
    case 'hilo.actividad':
      return d.texto ? `  · ${d.hilo}: ${d.texto}` : null;
    case 'activo.guardado':
      return `activo ${d.tipo} ${d.url} (${d.origen}, ${d.confirmado})`;
    case 'hormiga.llamada':
      return `¡fum! ${d.clave}: ${d.motivo ?? ''}`;
    case 'hormiga.descartada':
      return `hoy no entra ${d.clave}: ${d.motivo ?? ''}`;
    case 'tunel.creado':
      return `¡pum! túnel de ${d.hormiga}: ${d.camaras.map((c: any) => c.clave).join(', ')}`;
    case 'camara.estado':
      return d.estado === 'revisando' || d.estado === 'construyendo' ? `  · ${d.clave} ${d.estado}: ${d.etiqueta ?? ''}` : `cámara ${d.clave} → ${d.estado}${d.semaforo ? ` (${d.semaforo})` : ''}${d.porque ? ` · ${String(d.porque).slice(0, 140)}` : ''}`;
    case 'hallazgo.guardado':
      return `  hallazgo [${d.semaforo}] ${String(d.resumen).slice(0, 140)} · fuentes: ${d.evidencias.map((x: any) => x.url ?? x.tipo).join(', ').slice(0, 160)}`;
    case 'entregable.listo':
      return `LISTO ${d.tipo} v${d.version} · ${d.archivos.length} archivo/s · vista: ${d.vista.map((b: any) => b.tipo).join(',')}`;
    case 'alerta.creada':
      return `ALERTA ${d.tipo}: ${String(d.texto).slice(0, 160)}`;
    case 'competidor.guardado':
      return `competidor: ${d.nombre} ${d.url ?? ''}`;
    case 'asesor.anotado':
      return `para el asesor: ${d.tema}`;
    case 'puntaje.actualizado':
      return `calificación: antes ${d.antes ?? '—'} · ahora ${d.ahora ?? '—'}`;
    case 'resumen.listo':
      return `RESUMEN: ${String(d.texto).slice(0, 200)}`;
    case 'aviso':
      return `AVISO (${d.tono}): ${d.texto}`;
    case 'negocio.actualizado':
      return `negocio: ${d.nombre ?? '—'} · ${d.giro ?? '—'} · ${d.tipo ?? '—'} · ${d.ciudad ?? '—'} · etapa ${d.etapa}`;
    default:
      return null;
  }
}

/** Qué contesta el "dueño" a una pregunta sin botones. */
function respuestaLibre(pregunta: string): string {
  if (/whats|n[uú]mero|tel[eé]fono/i.test(pregunta)) return 'Después';
  if (/ciudad|d[oó]nde/i.test(pregunta)) return 'En Puebla, en mi local';
  if (/precio|cu[aá]nto/i.test(pregunta)) return 'Eso lo vemos después';
  return 'No sé, lo vemos después';
}

async function principal(): Promise<number> {
  decir(`Servidor: ${BASE}`);
  const salud = await pedir<{ ia: string; datos: string; piezas?: { sinCargar?: string[] } }>('/api/salud');
  decir(`IA ${salud.ia} · datos ${salud.datos}${salud.piezas?.sinCargar?.length ? ` · NO CARGARON: ${salud.piezas.sinCargar.join(', ')}` : ''}`);
  // El negocio de ejemplo no existe. Con la IA de verdad, lo que la Gerenta encuentra con ese nombre son cuentas
  // reales de terceros: si este dueño de prueba dijera "sí, es mío", sus soluciones y su página pública saldrían
  // con los enlaces y los datos de otro negocio (pasó el 11 de diciembre). Por eso ahí contesta "no, es otro".
  const confirma = CONFIRMAR ? CONFIRMAR === 'si' : salud.ia !== 'real';
  decir(`A lo que encuentre en internet este dueño contesta: ${confirma ? 'sí, es mío' : 'no, es otro'}`);
  const { id } = await pedir<{ id: string }>('/api/negocios', { frase: FRASE, enlaces: ENLACES });

  let desde = 0;
  let ultimoCambio = Date.now();
  const contestados = new Set<string>();
  const aprobados = new Set<string>();
  const saltadas = new Set<string>();
  const elegidos = new Set<string>();
  const tareasVistas = new Set<string>();
  let pidioResumen = false;

  for (;;) {
    const { eventos } = await pedir<{ eventos: Evento[] }>(`/api/negocios/${id}/eventos?desde=${desde}`);
    for (const e of eventos) {
      desde = e.id;
      ultimoCambio = Date.now();
      const linea = CALLADO ? null : contar(e);
      if (linea) decir(linea);
    }
    const estado = await pedir<EstadoNegocio>(`/api/negocios/${id}`);

    // 1) La lista "¿es tuyo?" de la Gerenta (acuerdo A): cada renglón sin despertarla y luego un solo "Continuar".
    //    Lo que viene marcado salió de SU página (ya confirmada): "sí". Lo encontrado buscando: según --confirmar.
    const lista = estado.mensajes.filter((m) => m.hilo === 'gerenta' && m.tarjetas.length > 0).slice(-1)[0];
    const ultimoGerenta = estado.mensajes.filter((m) => m.hilo === 'gerenta').slice(-1)[0];
    if (lista && ultimoGerenta?.id === lista.id && !contestados.has(lista.id) && !estado.actividad.gerenta) {
      contestados.add(lista.id);
      const respuestas = lista.tarjetas
        .filter((x) => x.estado === 'pendiente')
        .map((t) => {
          const si = t.marcada === true || confirma;
          decir(`DUEÑO → ${si ? 'sí, es mío' : 'no, es otro'}: ${t.dato ? `${t.dato} ${t.titulo}` : t.url}${t.origen ? ` (${t.origen})` : ''}`);
          return { activoId: t.activoId, confirmado: si ? 'si' : 'no' };
        });
      // Como la interfaz: los renglones tocados y el "Continuar" en una sola llamada (`POST …/lista`).
      await pedir(`/api/negocios/${id}/lista`, { respuestas });
      await esperar(400);
      continue;
    }

    // 1a) Tareas que le dejan (acuerdo D): este dueño de prueba no hizo nada de verdad, así que las deja para después.
    for (const t of (estado.tareas ?? []).filter((x) => x.estado === 'pendiente' && !tareasVistas.has(x.id))) {
      tareasVistas.add(t.id);
      await pedir(`/api/negocios/${id}/tareas/${encodeURIComponent(t.id)}`, { estado: 'despues' });
      decir(`DUEÑO → después (tarea "${t.titulo}")`);
    }

    // 1b) Lo que una hormiguita pidió para una cámara (captura, foto…): este dueño de prueba toca "Después".
    // Una sola por vuelta y se vuelve a leer el estado: ese "Después" limpia la petición de toda la hormiguita y,
    // con el estado viejo, los siguientes se leían como "omite la cámara completa" (así quedaban omitidos, sin
    // que nadie lo pidiera, el logo, el manual y las plantillas).
    const pidiendo = estado.camaras.find((x) => x.necesita && x.estado !== 'omitido' && x.estado !== 'listo' && !saltadas.has(x.id));
    if (pidiendo) {
      saltadas.add(pidiendo.id);
      await pedir(`/api/negocios/${id}/camaras/${pidiendo.id}/accion`, { accion: 'omitir' });
      decir(`DUEÑO → después (lo que pedía ${pidiendo.clave})`);
      await esperar(400);
      continue;
    }

    // 2) Preguntas (de la Gerenta o de una hormiguita): contesta el primer botón o una frase.
    const quieto = Date.now() - ultimoCambio > 2500;
    for (const hilo of new Set(estado.mensajes.map((m) => m.hilo))) {
      const delHilo = estado.mensajes.filter((m) => m.hilo === hilo);
      const ultimo = delHilo[delHilo.length - 1];
      if (!ultimo || ultimo.autor === 'dueno' || contestados.has(ultimo.id) || estado.actividad[hilo] || ultimo.tarjetas.length > 0) continue;
      // Si pide una captura, foto o archivo, lo dejamos para después (este dueño de prueba no tiene fotos).
      const pideArchivo = !!ultimo.pide && ultimo.pide.tipo !== 'dato';
      const pregunta = ultimo.botones.length > 0 || ((!!ultimo.pide || /\?\s*$/.test(ultimo.texto.trim())) && quieto);
      if (!pregunta) continue;
      contestados.add(ultimo.id);
      const dejar = ultimo.botones.find((b) => /despu[eé]s|omitir|no tengo/i.test(b.texto));
      const boton = pideArchivo ? dejar : ultimo.pide ? undefined : ultimo.botones[0];
      const texto = pideArchivo ? (dejar?.texto ?? 'Después') : ultimo.pide ? respuestaLibre(ultimo.texto) : (ultimo.botones[0]?.texto ?? respuestaLibre(ultimo.texto));
      await pedir(`/api/negocios/${id}/mensajes`, { hilo, texto, camaraId: ultimo.camaraId, ...(boton ? { boton: boton.valor } : {}) });
    }

    // 3) Soluciones listas: aprobar (y publicar la landing) si se pidió.
    if (APROBAR) {
      for (const e of estado.entregables.filter((x) => x.estado === 'listo' && !aprobados.has(`${x.id}:${x.version}`))) {
        aprobados.add(`${e.id}:${e.version}`);
        // Si trae opciones sin elegir (los tres logos), primero se elige una, como obliga la interfaz. Elegir manda a
        // hacer la versión final: se aprueba en una vuelta posterior, cuando esa versión ya esté lista.
        const sinElegir = e.vista.find((b) => b.tipo === 'opciones' && !b.elegida);
        if (sinElegir && sinElegir.tipo === 'opciones' && sinElegir.opciones[0] && !elegidos.has(e.id)) {
          elegidos.add(e.id);
          await pedir(`/api/negocios/${id}/entregables/${e.id}/accion`, { accion: 'elegir', opcion: sinElegir.opciones[0].id });
          decir(`DUEÑO → elige "${sinElegir.opciones[0].titulo}" · ${e.tipo}`);
          continue;
        }
        const accion = e.salidas.conectar === 'publicar' ? 'publicar' : 'me_gusta';
        await pedir(`/api/negocios/${id}/entregables/${e.id}/accion`, { accion });
        decir(`DUEÑO → ${accion} · ${e.tipo}`);
      }
    }

    // Con --aprobar, la etapa pasa sola a "resumen" cuando todo quedó. Sin --aprobar, las soluciones se quedan
    // esperando su visto bueno (la etapa sigue en "trabajando"): basta con que llegue el resumen que pidió el dueño.
    const fin = estado.cierre != null && (estado.negocio.etapa === 'resumen' || pidioResumen);
    const trabajoVivo = estado.camaras.some((c) => c.estado === 'por_revisar' || c.estado === 'revisando' || c.estado === 'construyendo') || Object.values(estado.actividad).some(Boolean);
    // Sin --aprobar, cuando ya no hay nada trabajando pedimos el resumen como lo haría el dueño.
    if (!fin && !APROBAR && !pidioResumen && estado.negocio.etapa === 'trabajando' && estado.camaras.length > 0 && !trabajoVivo && Date.now() - ultimoCambio > 6000) {
      pidioResumen = true;
      await pedir(`/api/negocios/${id}/resumen`, {});
      decir('DUEÑO → vamos a mi resumen');
    }

    if (fin || Date.now() - inicio > TOPE_MS) {
      const porColor = (color: string) => estado.camaras.filter((c) => c.semaforo === color).length;
      console.log('\n────────── Cierre ──────────');
      console.log(`Liga privada: ${BASE.replace(/:\d+$/, (p) => p)}/?n=${id}`);
      console.log(`Etapa: ${estado.negocio.etapa} · tardó ${Math.round((Date.now() - inicio) / 1000)} s · ${desde} eventos`);
      console.log(`Negocio: ${estado.negocio.nombre ?? '—'} · giro ${estado.negocio.giro ?? '—'} · ${estado.negocio.tipo ?? '—'} · ${estado.negocio.ciudad ?? '—'}`);
      console.log(`Hormiguitas: ${estado.hormigas.filter((h) => h.activada).map((h) => h.clave).join(', ')}`);
      console.log(`Cámaras: ${estado.camaras.length} → verde ${porColor('verde')} · amarillo ${porColor('amarillo')} · rojo ${porColor('rojo')} · gris ${porColor('gris')}`);
      console.log(`Hallazgos: ${estado.hallazgos.length} (sin evidencia: ${estado.hallazgos.filter((h) => h.evidencias.length === 0).length})`);
      console.log(`Soluciones: ${estado.entregables.map((e) => `${e.tipo}:${e.estado}`).join(' ') || 'ninguna'}`);
      console.log(`Calificación: antes ${estado.puntaje.antes ?? '—'} → ahora ${estado.puntaje.ahora ?? '—'}`);
      console.log(`Alertas ${estado.alertas.length} · competidores ${estado.competidores.length} · para el asesor ${estado.asesor.length}`);
      const llamadas = estado.hormigas.filter((h) => h.activada && h.clave !== 'gerenta');
      const presentadas = llamadas.filter((h) => estado.mensajes.some((m) => m.hilo === h.clave && m.presentacion));
      console.log(`Presentaciones: ${presentadas.length} de ${llamadas.length} · preguntas de la Gerenta con botones: ${estado.mensajes.filter((m) => m.hilo === 'gerenta' && m.autor === 'hormiga' && m.botones.length > 0).length}`);
      const tareas = estado.tareas ?? [];
      console.log(`Tareas: ${tareas.length}${tareas.length ? ` (${tareas.map((t) => `${t.titulo}: ${t.estado}`).join(' · ')})` : ''}`);
      const publicada = estado.entregables.find((e) => e.publicadoUrl);
      if (publicada) console.log(`Publicado: ${BASE}${publicada.publicadoUrl}`);
      const salas = estado.camaras.filter((c) => c.clave.endsWith('.personalizado'));
      console.log(`Trabajo personalizado: ${salas.length ? salas.map((c) => c.hormiga).join(', ') : 'ninguno'}`);
      if (!fin) console.log('NO llegó al resumen dentro del tope.');
      if (fin && ENCARGO) return (await probarEncargo(id, desde)) ? 0 : 1;
      return fin ? 0 : 1;
    }
    await esperar(1200);
  }
}

/** Le pide algo al primer "Trabajo personalizado" y espera a que su solución quede lista (hasta 4 minutos). */
async function probarEncargo(id: string, desdeAntes: number): Promise<boolean> {
  const limite = Date.now() + 4 * 60_000;
  let desde = desdeAntes;
  let sala: EstadoNegocio['camaras'][number] | undefined;
  for (;;) {
    const estado = await pedir<EstadoNegocio>(`/api/negocios/${id}`);
    sala = estado.camaras.find((c) => c.clave.endsWith('.personalizado') && c.estado === 'semaforo');
    if (sala || Date.now() > limite) break;
    await esperar(1500);
  }
  if (!sala) {
    console.log('ENCARGO: no apareció ningún "Trabajo personalizado".');
    return false;
  }
  console.log(`\n────────── Encargo (${sala.hormiga}) ──────────`);
  await pedir(`/api/negocios/${id}/mensajes`, { hilo: sala.hormiga, texto: ENCARGO, camaraId: sala.id });
  decir(`DUEÑO → ${sala.hormiga}: ${ENCARGO}`);
  for (;;) {
    const { eventos } = await pedir<{ eventos: Evento[] }>(`/api/negocios/${id}/eventos?desde=${desde}`);
    for (const e of eventos) {
      desde = e.id;
      const linea = CALLADO ? null : contar(e);
      if (linea) decir(linea);
    }
    const estado = await pedir<EstadoNegocio>(`/api/negocios/${id}`);
    const camara = estado.camaras.find((c) => c.id === sala!.id);
    const entregable = camara?.entregableId ? estado.entregables.find((e) => e.id === camara.entregableId) : undefined;
    if (entregable && entregable.estado === 'listo' && entregable.version > 0) {
      console.log(`ENCARGO listo: "${entregable.titulo}" · vista: ${entregable.vista.map((b) => b.tipo).join(',')} · tareas: ${(estado.tareas ?? []).filter((t) => t.camaraId === sala!.id).length}`);
      return true;
    }
    if (Date.now() > limite) {
      console.log(`ENCARGO: no quedó listo en 4 minutos (habitación ${camara?.estado ?? '—'}).`);
      return false;
    }
    await esperar(1500);
  }
}

principal().then(
  (codigo) => process.exit(codigo),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
