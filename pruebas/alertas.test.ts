import { describe, expect, it } from 'vitest';
import { crearNegocio, nucleo } from '../server/nucleo';

/**
 * Varias hormiguitas ven el mismo riesgo cada una por su lado. En producción (11 de diciembre) el resumen de un
 * negocio salió con cinco alertas que decían lo mismo del mismo Instagram, con otras palabras.
 */
describe('alertas de riesgo', () => {
  it('guarda una sola alerta por sitio cuando varias hormiguitas dudan de la misma cuenta', async () => {
    const { id } = await crearNegocio({ frase: 'Vendo pasteles para bodas, se llama Dulce Lupita' });
    const publicacion = 'https://www.instagram.com/p/DUG3LOFjD3f/';
    await nucleo.crearAlerta(id, { tipo: 'datos_distintos', titulo: 'Tus redes no coinciden contigo', texto: 'El Instagram leído habla de otra ciudad.', fuenteUrl: publicacion });
    await nucleo.crearAlerta(id, { tipo: 'cuenta_ajena', titulo: 'Instagram que quizá no es tuyo', texto: 'Habla de otra ciudad.', fuenteUrl: 'https://instagram.com/dulcelupitaoficial/' });
    await nucleo.crearAlerta(id, { tipo: 'datos_distintos', titulo: 'Tu Instagram habla de otra ciudad', texto: 'Da una dirección en otra ciudad.', fuenteUrl: publicacion });

    // Otro sitio, u otro tipo de riesgo, sí son alertas distintas.
    await nucleo.crearAlerta(id, { tipo: 'datos_distintos', titulo: 'Tu teléfono es distinto en Facebook', texto: 'No coincide con el de tu página.', fuenteUrl: 'https://www.facebook.com/dulcelupita' });
    await nucleo.crearAlerta(id, { tipo: 'dominio_ocupado', titulo: 'dulcelupita.com ya tiene dueño', texto: 'Asegura el .com.mx.' });
    await nucleo.crearAlerta(id, { tipo: 'marca_parecida', titulo: 'Se parece a "Dulce Lupe"', texto: 'Revísalo antes de registrar.', fuenteUrl: 'https://marcia.impi.gob.mx/marcas/search/result?s=1' });
    await nucleo.crearAlerta(id, { tipo: 'marca_parecida', titulo: 'Se parece a "Lupita Dulces"', texto: 'Revísalo antes de registrar.', fuenteUrl: 'https://marcia.impi.gob.mx/marcas/search/result?s=2' });

    const titulos = (await nucleo.leerEstado(id)).alertas.map((a) => a.titulo);
    expect(titulos).toEqual([
      'Tus redes no coinciden contigo',
      'Tu teléfono es distinto en Facebook',
      'dulcelupita.com ya tiene dueño',
      'Se parece a "Dulce Lupe"',
      'Se parece a "Lupita Dulces"',
    ]);
  });
});
