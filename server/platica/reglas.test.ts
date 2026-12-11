import { describe, expect, it } from 'vitest';
import { ciudadDeFrase, claveDePeticion, esParaDespues, interpretar, normalizarWhatsapp, revisarTexto, temaParaAsesor } from './reglas';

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

  it('WhatsApp, tono y temas para el asesor', () => {
    expect(normalizarWhatsapp('Es el 222 123 4567')).toBe('522221234567');
    expect(normalizarWhatsapp('+52 1 222 123 4567')).toBe('522221234567');
    expect(revisarTexto('Te armo tu landing page')).toContain('landing');
    expect(revisarTexto('¿Tienes página? ¿Y logo?')).toContain('UNA pregunta');
    expect(revisarTexto('¿Tienes página web?')).toBeNull();
    expect(temaParaAsesor('¿Cuánto debería cobrar por un pastel?')).toBe('Cuánto y cómo cobrar');
    expect(temaParaAsesor('¿Cómo le hago con el SAT?')).toBe('Facturación e impuestos');
    expect(temaParaAsesor('Quiero vender más')).toBe('Cómo vender más');
  });
});
