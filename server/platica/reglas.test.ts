import { describe, expect, it } from 'vitest';
import type { FilaNegocio } from '../tipos';
import { avisoTrato, ciudadDeFrase, claveDePeticion, decisionesPorReglas, esParaDespues, interpretar, normalizarWhatsapp, revisarTexto, temaParaAsesor, tratoConNombreDelNegocio } from './reglas';

describe('reglas de la plática', () => {
  it('lee la ciudad de la frase solo si es una conocida', () => {
    expect(ciudadDeFrase('Vendo pasteles para bodas en Puebla, se llama Dulce Lupita')).toBe('Puebla');
    expect(ciudadDeFrase('Tacos al pastor en la CDMX')).toBe('Ciudad de México');
    expect(ciudadDeFrase('Soy de Monterrey y vendo ropa')).toBe('Monterrey');
    expect(ciudadDeFrase('Vendo en Mercado Libre desde San Luis Potosí')).toBe('San Luis Potosí');
    expect(ciudadDeFrase('Pastelería en Nuevo León')).toBe('Nuevo León');
    // Sin adivinar: nada que no esté en la lista ni estados con "de" (calles).
    expect(ciudadDeFrase('Vendo guitarras en línea')).toBeNull();
    expect(ciudadDeFrase('Hago consultoría en TI')).toBeNull();
    expect(ciudadDeFrase('Tengo una estética en la calle de Hidalgo')).toBeNull();
  });

  it('"Lo dejo para después." deja la pregunta omitida y no se guarda como dato', () => {
    expect(interpretar('ciudad', null, 'Lo dejo para después.')).toEqual({ perfil: { notas: { omitido_ciudad: 'despues' } } });
    expect(interpretar('whatsapp', null, 'después')).toEqual({ perfil: { notas: { omitido_whatsapp: 'despues' } } });
    expect(interpretar('cliente', 'despues', 'Después')).toEqual({ perfil: { notas: { omitido_cliente: 'despues' } } });
    expect(interpretar('ciudad', null, 'Puebla')).toEqual({ negocio: { ciudad: 'Puebla' } });
    // "No sé" sí es respuesta en estas preguntas.
    expect(interpretar('pagina', 'no_se', 'No sé')).toEqual({ perfil: { notas: { pagina: 'no_se' } } });
    expect(interpretar('marca_registrada', 'no_se', 'No sé')).toEqual({ perfil: { marcaRegistrada: 'no_se' } });
    expect(esParaDespues('cliente:despues', 'Después')).toBe(true);
    expect(esParaDespues(null, 'Lo dejo para después.')).toBe(true);
    expect(esParaDespues(null, 'Puebla')).toBe(false);
  });

  it('reconoce la pregunta por lo que pide', () => {
    expect(claveDePeticion({ tipo: 'dato', texto: 'Tu ciudad' })).toBe('ciudad');
    expect(claveDePeticion({ tipo: 'archivo', texto: 'Tu logo' })).toBe('logo');
    expect(claveDePeticion({ tipo: 'captura', texto: 'Otra cosa' })).toBeNull();
    expect(claveDePeticion(null)).toBeNull();
  });

  it('H-25: si no sabemos dónde atiende, el llamado no afirma "Vendes en línea" ni "local"', () => {
    const base = { id: 'n', slug: null, nombre: 'Tamales Doña Mary', frase: 'Vendo tamales ricos', giro: 'Tamales', ciudad: null, whatsapp: '522221234567', etapa: 'platica', creadoEn: '', perfil: {} };
    const sinTipo = decisionesPorReglas({ ...base, tipo: null, cliente: null } as unknown as FilaNegocio, []);
    const visibilidad = sinTipo.find((d) => d.hormiga === 'visibilidad')!;
    expect(visibilidad.activar).toBe(true);
    expect(visibilidad.motivo).not.toMatch(/en l[ií]nea|local|atiendes/i);
    for (const d of sinTipo) expect(d.motivo, d.hormiga).not.toMatch(/vendes en l[ií]nea|negocio local/i);
    const enLinea = decisionesPorReglas({ ...base, tipo: 'en_linea', cliente: 'personas' } as unknown as FilaNegocio, []);
    expect(enLinea.find((d) => d.hormiga === 'visibilidad')?.motivo).toContain('Vendes en línea');
    // "Empresas" sin saber si es en línea: no se apaga Visibilidad con un motivo inventado.
    const empresas = decisionesPorReglas({ ...base, tipo: null, cliente: 'empresas' } as unknown as FilaNegocio, []);
    expect(empresas.find((d) => d.hormiga === 'visibilidad')?.motivo).not.toMatch(/en l[ií]nea/i);
  });

  it('WhatsApp, tono y temas para el asesor', () => {
    expect(normalizarWhatsapp('Es el 222 123 4567')).toBe('522221234567');
    expect(normalizarWhatsapp('+52 1 222 123 4567')).toBe('522221234567');
    expect(revisarTexto('Te armo tu landing page')).toContain('landing');
    expect(revisarTexto('¿Tienes página? ¿Y logo?')).toContain('UNA pregunta');
    expect(revisarTexto('¿Tienes página web?')).toBeNull();
    expect(revisarTexto('Tu rosa es el #D9467A en HEX')).toContain('HEX');
    expect(revisarTexto('Ya guardé tus colores con sus tonos exactos.')).toBeNull();
    expect(temaParaAsesor('¿Cuánto debería cobrar por un pastel?')).toBe('Cuánto y cómo cobrar');
    expect(temaParaAsesor('¿Cómo le hago con el SAT?')).toBe('Facturación e impuestos');
    expect(temaParaAsesor('Quiero vender más')).toBe('Cómo vender más');
  });

  it('B3: no se le habla al dueño con un pedazo del nombre de su negocio', () => {
    const t = tratoConNombreDelNegocio;
    expect(t('¡Lupita, qué gusto acompañarte! Ya quedó lo principal.', 'Dulce Lupita')).toBe('Lupita');
    expect(t('¡Hola, Lupita! Ya quedó tu logo.', 'Dulce Lupita')).toBe('Lupita');
    expect(t('Hola Lupita, ya quedó tu logo.', 'Dulce Lupita')).toBe('Lupita');
    expect(t('Ya quedó lo principal. Gracias, Lupita.', 'Dulce Lupita')).toBe('Lupita');
    expect(t('¡Don Pepe, ya quedó tu página!', 'Tacos Don Pepe')).toBe('Don Pepe');
    expect(t('¡Rosita, qué bonitas flores!', 'Florería Rosita')).toBe('Rosita');
    // El nombre completo le habla al negocio; como sujeto o en minúsculas tampoco es trato.
    expect(t('¡Felicidades, Dulce Lupita!', 'Dulce Lupita')).toBeNull();
    expect(t('Dulce Lupita va por muy buen camino.', 'Dulce Lupita')).toBeNull();
    expect(t('Tu voz será cercana, dulce y confiable.', 'Dulce Lupita')).toBeNull();
    expect(t('Tu marca se siente cercana, dulce.', 'Dulce Lupita')).toBeNull();
    expect(t('¡Qué gusto! Ya quedó todo.', 'Dulce Lupita')).toBeNull();
    expect(t('¡La Espiga, qué gusto!', 'Panadería La Espiga')).toBeNull();
    expect(t('¡Lupita, qué gusto!', 'Lupita')).toBeNull();
    expect(t('¡Hola!', null)).toBeNull();
    expect(avisoTrato('Lupita')).toContain('no su nombre');
  });
});
