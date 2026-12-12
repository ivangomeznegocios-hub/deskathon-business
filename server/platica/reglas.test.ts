import { describe, expect, it } from 'vitest';
import type { FilaNegocio } from '../tipos';
import { CLAVES_PENDIENTES, FUERA_DE_ALCANCE, avisoTrato, esRelleno, ciudadDeFrase, claveDePeticion, decisionesPorReglas, esParaDespues, interpretar, noEntiende, normalizarWhatsapp, revisarDecisiones, revisarTexto, temaParaAsesor, tratoConNombreDelNegocio } from './reglas';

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
    // Pedido de F5: botones de las soluciones (valor "despues") y frases de "te lo paso después".
    expect(esParaDespues('despues', 'Después te las paso')).toBe(true);
    for (const t of ['Después te las paso', 'Te los paso después', 'Las subo después', 'Lo agrego después', 'Lo decido después', 'Mañana te lo mando', 'Lo checo mañana', 'Bueno, te lo mando al rato']) {
      expect(esParaDespues(null, t), t).toBe(true);
    }
    for (const t of ['Paso a domicilio', 'Te mando fotos de mis pasteles', 'Vendo pasteles y después galletas', 'Mañana']) {
      expect(esParaDespues(null, t), t).toBe(false);
    }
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
    // B3: sin IA no se buscó nada: el llamado no dice "No encontré tu página" ni que ahí lo buscan sus clientes.
    for (const d of sinTipo) expect(d.motivo, d.hormiga).not.toMatch(/no encontr|te buscan tus clientes/i);
    expect(sinTipo.find((d) => d.hormiga === 'infraestructura')?.motivo).toBe('Te armamos tu página con cotizador y WhatsApp.');
    const sinPagina = decisionesPorReglas({ ...base, tipo: null, cliente: null, perfil: { notas: { pagina: 'no' } } } as unknown as FilaNegocio, []);
    expect(sinPagina.find((d) => d.hormiga === 'infraestructura')?.motivo).toBe('Todavía no tienes página: te armamos una con cotizador y WhatsApp.');
    // Dijo que no usa WhatsApp: no se le promete un botón de WhatsApp.
    const sinWhats = decisionesPorReglas({ ...base, tipo: null, cliente: null, whatsapp: null, perfil: { telefono: '222 123 4567', notas: { omitido_whatsapp: 'no_tiene' } } } as unknown as FilaNegocio, []);
    expect(sinWhats.find((d) => d.hormiga === 'infraestructura')?.motivo).toBe('Te armamos tu página con cotizador y tu teléfono.');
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
    // B3: "Adultos que necesitan inglés para su trabajo" es a personas, con sus palabras.
    expect(interpretar('cliente', null, 'Adultos que necesitan inglés para su trabajo')).toEqual({ negocio: { cliente: 'personas' }, perfil: { publico: 'Adultos que necesitan inglés para su trabajo' } });
    expect(interpretar('cliente', null, 'Alumnos de prepa')?.negocio?.cliente).toBe('personas');
    // B3: lo que cuesta el servicio no lo dice ninguna hormiguita (sin inventar precio): lo ve un asesor, con y sin IA.
    for (const x of ['¿Y cuánto me va a costar todo esto?', '¿Cuánto cuesta esto?', '¿Esto tiene costo?', '¿Cuánto les pago?', '¿Es gratis?', '¿Cuánto me cobran?', 'Oye, ¿tiene costo?', '¿Hay que pagar algo?']) {
      expect(FUERA_DE_ALCANCE.test(x), x).toBe(true);
      expect(temaParaAsesor(x), x).toBe('Lo que cuesta el servicio');
    }
    // Lo que el dueño cuenta de su negocio no es una pregunta por el servicio.
    for (const x of ['Mi pastel cuesta $450', '¿Cuánto cuesta un pastel de 3 pisos?', 'Hay que pagar la luz', 'El envío es gratis', 'El envío tiene costo', 'Esto tiene que ver con mis pasteles', 'Doy muestras gratis']) {
      expect(FUERA_DE_ALCANCE.test(x), x).toBe(false);
    }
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

describe('B3 · "No entiendo" no es una respuesta', () => {
  it('en ninguna pregunta se guarda como dato (ni como giro, ni como "no tengo")', () => {
    for (const clave of CLAVES_PENDIENTES) {
      for (const t of ['No entiendo', '¿Qué es eso?', 'No me queda claro', '¿Mande?', '¿Cómo?', 'No sé qué es eso', '¿A qué te refieres?']) {
        expect(interpretar(clave, null, t), `${clave}: ${t}`).toBeNull();
      }
    }
    // Las respuestas de verdad se siguen guardando.
    expect(interpretar('ciudad', null, 'Cómo no, en Puebla')).toEqual({ negocio: { ciudad: 'Puebla' } });
    expect(interpretar('marca_registrada', null, 'No sé')).toEqual({ perfil: { marcaRegistrada: 'no_se' } });
    expect(interpretar('whatsapp', null, 'No tengo whatsapp')).toEqual({ perfil: { notas: { omitido_whatsapp: 'no_tiene' } } });
    // Solo cuenta si empieza así: una respuesta mezclada no se toma como "no entendió".
    expect(noEntiende('Pues no entiendo')).toBe(true);
    expect(noEntiende('Vendo ropa, no entiendo mucho de redes')).toBe(false);
    expect(noEntiende('Qué te digo, vendo pasteles')).toBe(false);
  });
});

describe('B3 · relleno en preguntas abiertas', () => {
  it('"Sí", "Claro", "Buenas tardes" o "jaja" no son su nombre, su giro ni su ciudad', () => {
    for (const clave of ['nombre', 'giro', 'ciudad', 'donde_atiende'] as const) {
      for (const t of ['Sí', 'Claro', 'Bueno', 'Buenas tardes', 'Ok gracias', 'Ajá', 'jaja', '👍', 'Sí claro']) {
        expect(interpretar(clave, null, t), `${clave}: ${t}`).toBeNull();
      }
    }
    // En las de sí o no, "Sí" o "Claro" sí son respuesta.
    expect(interpretar('marca_registrada', null, 'Claro')).toEqual({ perfil: { marcaRegistrada: 'si' } });
    expect(interpretar('pagina', null, 'Sí')).toEqual({ perfil: { notas: { pagina: 'si' } } });
    // Y una respuesta de verdad que empieza con relleno se lee normal.
    expect(interpretar('ciudad', null, 'Sí, en Puebla')).toEqual({ negocio: { ciudad: 'Puebla' } });
    expect(esRelleno('Buenas tardes')).toBe(true);
    expect(esRelleno('Bueno Bonito')).toBe(false);
  });
});

describe('B3 · el llamado no promete nombres', () => {
  it('el equipo no propone nombres: un motivo que lo prometa se regresa a la IA', () => {
    const negocio = { id: 'n', nombre: null, whatsapp: '522221234567', perfil: {} } as unknown as FilaNegocio;
    const con = (marca: string) => [
      { hormiga: 'marca' as const, activar: true, motivo: marca },
      { hormiga: 'redes' as const, activar: true, motivo: 'Instagram y Facebook para tus pasteles.' },
      { hormiga: 'visibilidad' as const, activar: true, motivo: 'Tu ficha de Google para que te encuentren.' },
      { hormiga: 'infraestructura' as const, activar: true, motivo: 'Tu página con cotizador y WhatsApp.' },
      { hormiga: 'publicidad' as const, activar: false, motivo: 'Primero los cimientos.' },
    ];
    expect(revisarDecisiones(con('Todavía no tiene nombre ni logo: te ayudamos a elegir un nombre y armar tu logo.'), negocio, [])).toContain('no propone nombres');
    expect(revisarDecisiones(con('Te proponemos nombres y tu logo.'), negocio, [])).toContain('no propone nombres');
    expect(revisarDecisiones(con('Revisamos que tu nombre no choque con marcas conocidas y armamos tu logo.'), negocio, [])).toBeNull();
    expect(revisarDecisiones(con('Cuando tengas nombre, va en tu logo y tu página; mientras, tus colores.'), negocio, [])).toBeNull();
  });
});

describe('B3: el número de quien no usa WhatsApp', () => {
  it('"No uso WhatsApp, solo llamadas al…" se guarda como teléfono y ya no se le pide WhatsApp', () => {
    expect(interpretar('whatsapp', null, 'No uso WhatsApp, solo llamadas al 222 123 4567')).toEqual({
      perfil: { telefono: '222 123 4567', notas: { omitido_whatsapp: 'no_tiene' } },
    });
    expect(interpretar('whatsapp', null, 'el 222 123 4567 pero solo mensajes')).toEqual({ negocio: { whatsapp: '522221234567' } });
  });

  it('el tianguis, una plaza, un bazar o un carrito son un lugar donde lo visitan', () => {
    for (const texto of ['En el tianguis los domingos', 'Rento un espacio en una plaza', 'Tengo un carrito en la esquina', 'En la feria del pueblo']) {
      expect(interpretar('donde_atiende', null, texto), texto).toEqual({ negocio: { tipo: 'fisico' }, perfil: { atiendeEnZona: true } });
    }
    expect(interpretar('donde_atiende', null, 'En mi cocina y lo mando por paquetería')?.negocio?.tipo).toBe('mixto');
  });

  it('a quién le vende, en sus palabras aunque sea corto o traiga edades; lo genérico no se guarda', () => {
    expect(interpretar('cliente', null, 'A novias')).toEqual({ negocio: { cliente: 'personas' }, perfil: { publico: 'Novias' } });
    expect(interpretar('cliente', null, 'A señoras de 40 para arriba')?.perfil?.publico).toBe('Señoras de 40 para arriba');
    expect(interpretar('cliente', null, 'A gente de 25 a 40 años')?.perfil?.publico).toBe('Gente de 25 a 40 años');
    expect(interpretar('cliente', null, 'Al público en general')).toEqual({ negocio: { cliente: 'personas' } });
    expect(interpretar('cliente', null, 'A personas y a empresas')).toEqual({ negocio: { cliente: 'ambos' } });
    expect(interpretar('cliente', null, 'Los dos')).toEqual({ negocio: { cliente: 'ambos' } });
  });

  it('"No sé cómo se pasa el enlace" no es "no tengo"; "Nada, todo por WhatsApp" es solo WhatsApp; "Lupita nada más" es Lupita', () => {
    expect(interpretar('enlaces', null, 'No sé cómo se pasa el enlace')).toBeNull();
    expect(interpretar('redes', null, '¿Cómo lo copio?')).toBeNull();
    expect(interpretar('enlaces', null, 'No tengo')).toEqual({ perfil: { redesQueUsa: [], notas: { pagina: 'no' } } });
    expect(interpretar('enlaces', null, 'Nada, todo por WhatsApp')).toEqual({ perfil: { redesQueUsa: ['whatsapp'], notas: { pagina: 'no' } } });
    expect(interpretar('nombre', null, 'Pues Lupita nada más')).toEqual({ negocio: { nombre: 'Lupita' } });
    expect(interpretar('nombre', null, 'Dulce Lupita y ya')).toEqual({ negocio: { nombre: 'Dulce Lupita' } });
  });
});
