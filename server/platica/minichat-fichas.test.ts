/**
 * Mini-chat de cada hormiguita (B3): lo que contesta a "¿Quiénes sientes que son tu competencia?" (pedido de CF, 03:03)
 * y lo que ve de sus fichas para contestar "¿de dónde salieron las fotos?" (pedido de D5, 02:49). Sin IA (guion y
 * reglas). Negocios inventados.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClaveRama, Entregable } from '../../shared/contrato';
import { iaSimulada } from '../ia/simulador';
import type { EntornoTrabajo, Trabajo } from '../tipos';
import { armarEntradaHormiga, loQueDiceSuFicha, turnoHormiga } from './hormiga';
import { crearMemoria } from './memoria';

beforeAll(() => {
  process.env.IA_SILENCIO = '1';
});

function entorno(): EntornoTrabajo {
  const limite = Date.now() + 250_000;
  return { ia: iaSimulada, limite, quedaMs: () => limite - Date.now(), bitacora: () => undefined };
}
const trabajo = (negocioId: string, rama: ClaveRama): Trabajo => ({ id: 't', negocioId, tipo: 'platica', hormiga: rama, objetivoId: null, datos: {}, intentos: 0 });

const PREGUNTA = '¿Quiénes sientes que son tu competencia? Escríbeme 2 o 3 nombres o sus páginas y los comparo contigo.';

describe('B3 · lo que contesta a "¿Quiénes sientes que son tu competencia?" (CF)', () => {
  it('con nombres rehace «Tu competencia» con su texto (sin IA); "Después", "no sé" y las preguntas no la rehacen', async () => {
    const m = crearMemoria();
    const id = m.crear('Vendo pasteles para bodas, se llama Dulce Lupita');
    const comp = m.abrirTunel(id, 'visibilidad').find((c) => c.clave === 'visibilidad.competencia')!;
    expect(comp).toBeTruthy();
    const preguntar = () => m.nucleo.decir(id, 'visibilidad', { texto: PREGUNTA, botones: [{ valor: 'despues', texto: 'Después' }], camaraId: comp.id });
    const construcciones = () => m.llamadas.filter((l) => l.metodo === 'solicitarConstruccion');
    const contestar = async (texto: string) => {
      m.dueno(id, 'visibilidad', texto);
      await turnoHormiga(m, trabajo(id, 'visibilidad'), entorno());
      return m.hilo(id, 'visibilidad').at(-1)!;
    };

    await preguntar();
    expect(await contestar('DaMonts y Sweet Delight')).toMatchObject({
      texto: `¡Gracias! Te comparo con los que me dijiste; el resultado aparece en «${comp.titulo}» en un momento.`,
      camaraId: comp.id,
    });
    expect(construcciones()).toHaveLength(1);
    expect(construcciones()[0].args).toEqual([id, comp.id, { instruccion: 'DaMonts y Sweet Delight' }]);

    await preguntar();
    expect((await contestar('Después')).texto).toBe('¡Va! Lo dejamos para después. Cuando quieras, escríbeme sus nombres y te comparo con ellos.');
    await preguntar();
    expect((await contestar('No sé')).texto).toBe('¡Va! No pasa nada: si un día ubicas a alguno, escríbeme su nombre y te comparo.');
    await preguntar();
    expect((await contestar('No tengo competencia aquí')).texto).toBe('¡Va! No pasa nada: si un día ubicas a alguno, escríbeme su nombre y te comparo.');
    await preguntar();
    await contestar('¿Para qué sirve eso?');
    expect(construcciones()).toHaveLength(1);

    // Sin pregunta antes, "compárame con…" también la rehace.
    await contestar('Compárame con Pastelería La Esperanza');
    expect(construcciones()).toHaveLength(2);
    expect(construcciones()[1].args[2]).toEqual({ instruccion: 'Compárame con Pastelería La Esperanza' });

    // Si ya va de nuevo, no se le encima: se le dice cómo pedirlo cuando acabe.
    m.emitir(id, { tipo: 'camara.estado', datos: { ...comp, estado: 'construyendo' } });
    await preguntar();
    expect((await contestar('La Fama y Pastelería Lupita')).texto).toBe(
      `¡Gracias! «${comp.titulo}» va de nuevo en este momento; cuando acabe, toca "Hazlo de nuevo" ahí con sus nombres y te comparo con ellos.`,
    );
    expect(construcciones()).toHaveLength(2);
  });
});

describe('B3 · la plática ve lo que dicen sus fichas (D5)', () => {
  it('los avisos de cada solución y el estilo elegido van en su turno, para contestar "¿de dónde salieron las fotos?"', async () => {
    const aviso = 'Las fotos de la página son de muestra, de un banco de imágenes libre (con su crédito al pie): no son de tu negocio. Mándame las tuyas en el chat y las pongo en su lugar.';
    const m = crearMemoria();
    const id = m.crear('Vendo pasteles para bodas, se llama Dulce Lupita');
    const pagina = m.abrirTunel(id, 'infraestructura').find((c) => c.clave === 'infra.pagina')!;
    m.emitir(id, { tipo: 'camara.estado', datos: { ...pagina, estado: 'esperando_visto_bueno', entregableId: 'ent-landing' } });
    const entregable: Entregable = {
      id: 'ent-landing',
      camaraId: pagina.id,
      hormiga: 'infraestructura',
      tipo: 'landing',
      titulo: 'Tu página',
      estado: 'listo',
      version: 1,
      vista: [
        { tipo: 'sitio', titulo: 'Así se ve tu página', url: '/s/dulce-lupita' },
        {
          tipo: 'opciones',
          pregunta: '¿Cómo la prefieres?',
          opciones: [
            { id: 'estilo_fotos', titulo: 'Con fotos reales' },
            { id: 'estilo_ilustraciones', titulo: 'Con ilustraciones' },
            { id: 'estilo_colores', titulo: 'Solo mis colores' },
          ],
          elegida: 'estilo_fotos',
        },
        { tipo: 'aviso', tono: 'info', texto: aviso },
      ],
      archivos: [],
      miniaturaUrl: null,
      salidas: { descargar: false, conectar: 'publicar' },
      publicadoUrl: null,
      descargado: false,
      versiones: [],
      actualizadoEn: '',
    };
    m.emitir(id, { tipo: 'entregable.guardado', datos: entregable } as never);
    expect(loQueDiceSuFicha(entregable)).toBe(` · su ficha dice: "${aviso}" · estilo de sus imágenes: Con fotos reales`);
    // Lo largo se corta; sin avisos ni estilos no agrega nada.
    expect(loQueDiceSuFicha({ ...entregable, vista: [{ tipo: 'aviso', tono: 'bien', texto: 'x'.repeat(400) }] }).length).toBeLessThan(260);
    expect(loQueDiceSuFicha({ ...entregable, vista: [] })).toBe('');

    const estado = await m.nucleo.leerEstado(id);
    const negocio = (await m.nucleo.leerNegocio(id))!;
    const entrada = armarEntradaHormiga('infraestructura', negocio, estado, [], [], [], null);
    expect(entrada).toContain('solución: Tu página (listo, versión 1) · su ficha dice: "Las fotos de la página son de muestra');
    expect(entrada).toContain('estilo de sus imágenes: Con fotos reales');
  });
});
