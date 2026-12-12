/**
 * Lugares y confirmación de fichas (código puro, sin red). Carril C.  npx vitest run server/herramientas
 */
import { describe, expect, it } from 'vitest';
import { fichaCoincide, mismoSitio, telefonoDeWhatsapp } from './apify';
import { estadoDeFicha, estadoDeTexto, lugarDeFicha } from './lugares';

describe('lugares', () => {
  it('reconoce el estado de la ciudad que da el dueño', () => {
    const casos: [string, string | null][] = [
      ['Puebla', 'pue'], ['CDMX', 'cdmx'], ['Ciudad de México', 'cdmx'], ['el Centro de la Ciudad de México', 'cdmx'], ['Monterrey, N.L.', 'nl'],
      ['Nuevo León', 'nl'], ['León', 'gto'], ['Zapopan', 'jal'], ['Guadalajara, Jal.', 'jal'], ['Toluca', 'mex'], ['San Andrés Cholula', 'pue'],
      ['Cancún', 'qroo'], ['México', null], ['', null],
    ];
    for (const [texto, clave] of casos) expect(estadoDeTexto(texto)?.clave ?? null, texto).toBe(clave);
  });

  it('el estado de una ficha sale de su campo "estado" o del final de su dirección, nunca de la colonia', () => {
    expect(estadoDeFicha({ direccion: 'C. 77 #34, Col. Puebla, Venustiano Carranza, 15020 Ciudad de México, CDMX, México' })?.clave).toBe('cdmx');
    expect(estadoDeFicha({ estado: 'Cd. de México', direccion: 'C. 77 #34, Col. Puebla, Venustiano Carranza' })?.clave).toBe('cdmx');
    expect(estadoDeFicha({ estado: 'Pue.' })?.clave).toBe('pue');
    expect(estadoDeFicha({ direccion: 'Av. 5 de Mayo 210, Centro, 72000 Heroica Puebla de Zaragoza, Pue., México' })?.clave).toBe('pue');
    expect(estadoDeFicha({ direccion: 'Naucalpan de Juárez, Méx., México' })?.clave).toBe('mex');
    // Una calle con nombre de estado no dice dónde está.
    expect(estadoDeFicha({ direccion: 'Av. Hidalgo 5, Centro' })).toBeNull();
  });

  it('dice si la ficha es de otro estado u otra ciudad, y cómo nombrar el lugar', () => {
    const cdmx = { estado: 'Cd. de México', ciudad: 'Venustiano Carranza, Ciudad de México', direccion: 'C. 77 #34, Col. Puebla, Venustiano Carranza, 15020 Ciudad de México, CDMX, México' };
    expect(lugarDeFicha(cdmx, 'Puebla')).toEqual({ donde: 'la Ciudad de México', otroEstado: true, otraCiudad: true });
    expect(lugarDeFicha(cdmx, 'CDMX')).toEqual({ donde: 'la Ciudad de México', otroEstado: false, otraCiudad: false });
    expect(lugarDeFicha({ estado: 'Pue.', ciudad: 'Heroica Puebla de Zaragoza' }, 'Puebla')).toEqual({ donde: 'Puebla', otroEstado: false, otraCiudad: false });
    expect(lugarDeFicha({ estado: 'Jal.', ciudad: 'Zapopan' }, 'Guadalajara')).toEqual({ donde: 'Zapopan, Jalisco', otroEstado: false, otraCiudad: true });
    expect(lugarDeFicha({ estado: 'Pue.' }, null).otroEstado).toBeNull();
    expect(lugarDeFicha({}, 'Puebla')).toEqual({ donde: null, otroEstado: null, otraCiudad: null });
  });
});

describe('confirmar una ficha encontrada buscando', () => {
  const ficha = { nombre: 'Dulce Lupita', telefono: '+52 222 410 8899', sitioWeb: null };

  it('un nombre igualito NUNCA basta', () => {
    const c = fichaCoincide(ficha, { nombre: 'Dulce Lupita' });
    expect(c.coincide).toBe(false);
    expect(c.por).toEqual(['nombre']);
  });

  it('sí con su teléfono (también el de su WhatsApp) o con su página', () => {
    expect(fichaCoincide(ficha, { telefonos: ['2224108899'] }).coincide).toBe(true);
    expect(fichaCoincide(ficha, { telefonos: ['https://wa.me/522224108899'] }).coincide).toBe(true);
    expect(fichaCoincide({ ...ficha, telefono: null, sitioWeb: 'http://www.dulcelupita.mx/' }, { sitios: ['https://dulcelupita.mx/contacto'] }).por).toEqual(['página']);
    expect(fichaCoincide({ ...ficha, telefono: null, sitioWeb: 'https://wa.me/522224108899' }, { telefonos: ['222 410 8899'] }).por).toEqual(['teléfono']);
  });

  it('en Facebook, Instagram o Linktree tiene que ser el mismo usuario, no solo el mismo sitio', () => {
    expect(mismoSitio('https://www.facebook.com/dulcelupita', 'https://facebook.com/DulceLupita/')).toBe(true);
    expect(mismoSitio('https://www.facebook.com/dulcelupita', 'https://www.facebook.com/otronegocio')).toBe(false);
    expect(mismoSitio('https://linktr.ee/dulcelupita', 'https://linktr.ee/otra')).toBe(false);
    expect(mismoSitio('https://www.facebook.com/profile.php?id=1', 'https://www.facebook.com/profile.php?id=2')).toBe(false);
    expect(fichaCoincide({ ...ficha, telefono: null, sitioWeb: 'https://www.facebook.com/otronegocio' }, { sitios: ['https://www.facebook.com/dulcelupita'] }).coincide).toBe(false);
    expect(telefonoDeWhatsapp('https://api.whatsapp.com/send?phone=5212224108899&text=hola')).toBe('2224108899');
  });
});
