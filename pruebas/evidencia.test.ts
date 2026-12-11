import { describe, expect, it } from 'vitest';
import { normalizarUrl, validarHallazgo } from '../server/nucleo/evidencia';
import { ErrorSinEvidencia, type HallazgoNuevo } from '../server/tipos';

const reglas = {
  fuentesLeidas: ['https://www.instagram.com/dulcelupita.demo/?hl=es'],
  activos: ['https://maps.google.com/?cid=123'],
  archivoExiste: (id: string) => id === 'captura-1',
};

const base: HallazgoNuevo = { camara: 'redes.frecuencia', resumen: 'Tu última publicación fue hace 47 días.', semaforo: 'rojo', evidencias: [] };

describe('candado de evidencia', () => {
  it('normaliza direcciones', () => {
    expect(normalizarUrl('https://www.Instagram.com/Dulce/?hl=es')).toBe('instagram.com/dulce');
    expect(normalizarUrl('javascript:alert(1)')).toBeNull();
    expect(normalizarUrl('no es una liga')).toBeNull();
  });

  it('rechaza un hallazgo sin evidencia', async () => {
    await expect(validarHallazgo(base, reglas)).rejects.toBeInstanceOf(ErrorSinEvidencia);
  });

  it('rechaza un enlace que no se leyó', async () => {
    const h = { ...base, evidencias: [{ tipo: 'enlace' as const, fuente: 'Instagram', url: 'https://www.instagram.com/otro.negocio/' }] };
    await expect(validarHallazgo(h, reglas)).rejects.toThrow(/no se leyó/);
  });

  it('no deja citar todo un sitio por haber leído una de sus páginas', async () => {
    const h = { ...base, evidencias: [{ tipo: 'enlace' as const, fuente: 'Instagram', url: 'https://www.instagram.com/' }] };
    await expect(validarHallazgo(h, reglas)).rejects.toBeInstanceOf(ErrorSinEvidencia);
  });

  it('acepta un enlace leído, una subpágina y un activo confirmado', async () => {
    for (const url of ['https://instagram.com/dulcelupita.demo', 'https://www.instagram.com/dulcelupita.demo/p/abc/', 'https://maps.google.com/?cid=123']) {
      await expect(validarHallazgo({ ...base, evidencias: [{ tipo: 'enlace', fuente: 'Fuente', url, cita: 'x' }] }, reglas)).resolves.toBeUndefined();
    }
  });

  it('pide archivo en capturas y cita en datos del dueño y mediciones', async () => {
    await expect(validarHallazgo({ ...base, evidencias: [{ tipo: 'captura', fuente: 'Tu captura' }] }, reglas)).rejects.toBeInstanceOf(ErrorSinEvidencia);
    await expect(validarHallazgo({ ...base, evidencias: [{ tipo: 'captura', fuente: 'Tu captura', archivoId: 'captura-1' }] }, reglas)).resolves.toBeUndefined();
    await expect(validarHallazgo({ ...base, evidencias: [{ tipo: 'dato_del_dueno', fuente: 'Tú nos lo dijiste' }] }, reglas)).rejects.toBeInstanceOf(ErrorSinEvidencia);
    await expect(validarHallazgo({ ...base, evidencias: [{ tipo: 'medicion', fuente: 'Búsqueda en Google', cita: 'Búsqueda "x", 11 dic 2026: sin resultados.' }] }, reglas)).resolves.toBeUndefined();
  });
});
