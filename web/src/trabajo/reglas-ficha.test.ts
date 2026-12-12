import { describe, expect, it } from 'vitest';
import type { Camara, EstadoNegocio } from '../../../shared/contrato';
import { NEGOCIO_DEMO, camarasDemo } from '../../../shared/ejemplo';
import { estadoVacio } from '../../../shared/reductor';
import { anuncioDeGoogle, campoCorto, direccionDeFuente, fuenteDeEvidencia, pedirMasTrasTerminar, retratoDeHabitacion, tablaDeDatos, tituloRepetido } from './reglas-ficha';

describe('reglas de dibujo de las fichas', () => {
  it('el título de la propuesta no se repite (nombre de la habitación o uno de los dos primeros bloques)', () => {
    expect(tituloRepetido('Tu competencia', 'Tu competencia', [])).toBe(true);
    expect(tituloRepetido('Las redes que te convienen', 'Tus redes', [{}, { titulo: 'Las redes que te convienen ' }])).toBe(true);
    expect(tituloRepetido('Tu ficha de Google lista', 'Tu ficha de Google', [{ titulo: 'Tu ficha lista para copiar' }])).toBe(false);
    // El tercer bloque ya no cuenta: ahí el título sí ayuda.
    expect(tituloRepetido('Tu logo', 'Logo', [{}, {}, { titulo: 'Tu logo' }])).toBe(false);
  });

  it('tabla de datos: 4 columnas o más y datos cortos', () => {
    const columnas = ['Negocio', 'Estrellas', 'Reseñas', 'Fotos', 'Página', 'Puntos'];
    expect(tablaDeDatos(columnas, [['Dulce Lupita (tú)', '4.6', '23', '4', 'En camino', '58']])).toBe(true);
    expect(tablaDeDatos(['Red', 'Para qué', 'Qué hacer'], [['Instagram', 'Tu vitrina', 'Reactivarla']])).toBe(false);
    expect(tablaDeDatos(columnas, [['Dulce Lupita', '4.6', '23', '4', 'Tu página todavía no abre en celular', '58']])).toBe(false);
  });

  it('campo corto: un renglón de 32 letras o menos', () => {
    expect(campoCorto('Dulce Lupita Pastelería')).toBe(true);
    expect(campoCorto('Pasteles de boda y eventos hechos a tu medida en Puebla.')).toBe(false);
    expect(campoCorto('Lunes a viernes\n9 a 7')).toBe(false);
  });

  it('anuncio de Google: lo dice su plataforma', () => {
    expect(anuncioDeGoogle('Búsqueda en Google')).toBe(true);
    expect(anuncioDeGoogle('Búsquedas de Google')).toBe(true);
    expect(anuncioDeGoogle('Instagram y Facebook')).toBe(false);
  });

  it('"Pídele algo más" solo cuando su hormiguita ya terminó todas sus habitaciones', () => {
    const base = estadoVacio({ ...NEGOCIO_DEMO, etapa: 'trabajando' });
    const marca = camarasDemo('marca');
    const personalizado: Camara = { ...marca[0], id: 'cam-marca.personalizado', clave: 'marca.personalizado', titulo: 'Trabajo personalizado', estado: 'semaforo' };
    const con = (camaras: Camara[]): EstadoNegocio => ({ ...base, camaras });
    const todas = marca.map((c) => ({ ...c, estado: 'listo' as const }));
    expect(pedirMasTrasTerminar(con([...todas, personalizado]), todas[0])?.id).toBe('cam-marca.personalizado');
    // Falta una: todavía no.
    const casi = todas.map((c, i) => (i === 1 ? { ...c, estado: 'esperando_visto_bueno' as const } : c));
    expect(pedirMasTrasTerminar(con([...casi, personalizado]), casi[0])).toBeNull();
    // Sin su "Trabajo personalizado" (aún no aparece), no se ofrece.
    expect(pedirMasTrasTerminar(con(todas), todas[0])).toBeNull();
    // En el propio "Trabajo personalizado", tampoco.
    expect(pedirMasTrasTerminar(con([...todas, personalizado]), personalizado)).toBeNull();
    // Con una tarea tuya pendiente en otra de sus habitaciones (o en su encargo), todavía no terminó todas.
    const tarea = { id: 'tar-1', camaraId: todas[1].id, hormiga: 'marca' as const, titulo: 'Sube tu logo', detalle: null, red: null, pide: null, estado: 'pendiente' as const, respuesta: null, actualizadaEn: '2026-12-12T10:00:00Z' };
    expect(pedirMasTrasTerminar({ ...con([...todas, personalizado]), tareas: [tarea] }, todas[0])).toBeNull();
    expect(pedirMasTrasTerminar({ ...con([...todas, personalizado]), tareas: [{ ...tarea, camaraId: personalizado.id }] }, todas[0])).toBeNull();
    // Si la dejó para después, ya no la detiene.
    expect(pedirMasTrasTerminar({ ...con([...todas, personalizado]), tareas: [{ ...tarea, estado: 'despues' as const }] }, todas[0])?.id).toBe('cam-marca.personalizado');
  });
  it('de dónde salió la evidencia, sin "Lo medimos en" y con "tu" en minúscula a media frase', () => {
    expect(fuenteDeEvidencia('medicion', 'Búsqueda en Google')).toBe('Búsqueda en Google');
    expect(fuenteDeEvidencia('medicion', 'Consulta de dominios')).toBe('Consulta de dominios');
    expect(fuenteDeEvidencia('enlace', 'Tu página')).toBe('Lo leímos en tu página');
    expect(fuenteDeEvidencia('enlace', 'Instagram')).toBe('Lo leímos en Instagram');
    expect(fuenteDeEvidencia('captura', 'Tus reseñas')).toBe('Captura de tus reseñas');
    expect(fuenteDeEvidencia('dato_del_dueno', 'Tú nos lo dijiste')).toBe('Tú nos lo dijiste');
    // El perfil de una red se lee por su usuario; lo demás, con su dirección corta.
    expect(direccionDeFuente('https://www.instagram.com/dulcelupita.demo/')).toBe('@dulcelupita.demo');
    expect(direccionDeFuente('https://www.tiktok.com/@dulce_lupita')).toBe('@dulce_lupita');
    expect(direccionDeFuente('https://facebook.com/profile.php?id=123')).toBe('facebook.com/profile.php');
    expect(direccionDeFuente('https://www.instagram.com/p/C0abc/')).toBe('instagram.com/p/C0abc');
    expect(direccionDeFuente('https://dulcelupita.mx/pedidos')).toBe('dulcelupita.mx/pedidos');
    expect(direccionDeFuente('sin dirección')).toBe('sin dirección');
    expect(fuenteDeEvidencia('dato_del_dueno', '')).toBe('Dato tuyo');
    // "Tucán" no es "Tu": se queda igual.
    expect(fuenteDeEvidencia('enlace', 'Tucán Café')).toBe('Lo leímos en Tucán Café');
  });
  it('el retrato del encabezado se anima con lo que pasa en la habitación', () => {
    const base = camarasDemo('marca')[0];
    const con = (cambios: Partial<Camara>) => ({ ...base, ...cambios }) as Camara;
    expect(retratoDeHabitacion(con({ estado: 'construyendo' }), false, false)).toBe('trabajando');
    expect(retratoDeHabitacion(con({ estado: 'esperando_visto_bueno' }), true, false)).toBe('trabajando');
    expect(retratoDeHabitacion(con({ estado: 'esperando_visto_bueno', necesita: null }), false, true)).toBe('te_necesita');
    expect(retratoDeHabitacion(con({ estado: 'esperando_visto_bueno', necesita: null }), false, false)).toBe('listo_para_ver');
    expect(retratoDeHabitacion(con({ estado: 'listo', necesita: null }), false, false)).toBe('termino');
    expect(retratoDeHabitacion(con({ estado: 'semaforo', necesita: { tipo: 'captura', texto: 'Mándame una captura' } }), false, false)).toBe('te_necesita');
    expect(retratoDeHabitacion(con({ estado: 'semaforo', necesita: null }), false, false)).toBeNull();
  });
});
