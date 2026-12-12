/** Cliente real: habla con el servidor por HTTPS. Dueño: coordinador. */
import type { ClienteApi, ErrorApi } from '../../../shared/contrato';
import { plataforma } from '../plataforma';

export class ErrorServidor extends Error {
  constructor(
    mensaje: string,
    public codigo: string,
    public estadoHttp: number,
  ) {
    super(mensaje);
    this.name = 'ErrorServidor';
  }
}

const SIN_CONEXION = 'No pudimos conectarnos. Revisa tu internet y vuelve a intentar.';

async function pedir<T>(ruta: string, opciones: RequestInit = {}): Promise<T> {
  let respuesta: Response;
  try {
    respuesta = await fetch(plataforma.origenApi + ruta, opciones);
  } catch {
    throw new ErrorServidor(SIN_CONEXION, 'sin_conexion', 0);
  }
  const cuerpo = await respuesta.json().catch(() => null);
  if (!respuesta.ok) {
    const error = (cuerpo as ErrorApi | null)?.error;
    throw new ErrorServidor(error?.mensaje ?? 'Algo no salió bien. Vuelve a intentar en un momento.', error?.codigo ?? 'desconocido', respuesta.status);
  }
  return cuerpo as T;
}

const json = (metodo: string, datos?: unknown): RequestInit => ({
  method: metodo,
  // text/plain evita la consulta previa (preflight) desde el marco aislado del panel.
  headers: { 'content-type': 'text/plain;charset=UTF-8' },
  body: datos === undefined ? undefined : JSON.stringify(datos),
});

const n = (id: string) => `/api/negocios/${encodeURIComponent(id)}`;

export const clienteHttp: ClienteApi = {
  crearNegocio: (e) => pedir('/api/negocios', json('POST', e)),
  leerEstado: (id) => pedir(n(id)),
  leerEventos: (id, desde) => pedir(`${n(id)}/eventos?desde=${desde}`),
  enviarMensaje: (id, m) => pedir(`${n(id)}/mensajes`, json('POST', m)),
  confirmarActivo: async (id, activoId, confirmado, o) => {
    await pedir(`${n(id)}/activos/${encodeURIComponent(activoId)}`, json('POST', o?.turno === false ? { confirmado, turno: false } : { confirmado }));
  },
  continuarLista: (id, respuestas) => pedir(`${n(id)}/lista`, json('POST', { respuestas })),
  subirArchivo: (id, archivo, nombre) => {
    const forma = new FormData();
    forma.append('archivo', archivo, nombre);
    forma.append('nombre', nombre);
    return pedir(`${n(id)}/archivos`, { method: 'POST', body: forma });
  },
  activarHormiga: async (id, hormiga) => {
    await pedir(`${n(id)}/hormigas/${hormiga}/activar`, json('POST', {}));
  },
  accionEntregable: async (id, entregableId, a) => {
    await pedir(`${n(id)}/entregables/${encodeURIComponent(entregableId)}/accion`, json('POST', a));
  },
  accionCamara: async (id, camaraId, a) => {
    await pedir(`${n(id)}/camaras/${encodeURIComponent(camaraId)}/accion`, json('POST', a));
  },
  cambiarTarea: async (id, tareaId, c) => {
    await pedir(`${n(id)}/tareas/${encodeURIComponent(tareaId)}`, json('POST', c));
  },
  programarRevision: async (id, fecha) => {
    await pedir(`${n(id)}/seguimiento`, json('POST', { proximaRevision: fecha }));
  },
  pedirResumen: async (id) => {
    await pedir(`${n(id)}/resumen`, json('POST', {}));
  },
  leerPaquete: (id) => pedir(`${n(id)}/paquete`),
};
