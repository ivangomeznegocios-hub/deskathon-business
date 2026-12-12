import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { Tarea } from '../../../shared/contrato';

vi.mock('../estado', () => ({ acciones: { tarea: vi.fn() } }));
vi.mock('../platica/pendientes', () => ({ subirYMandar: vi.fn() }));
vi.mock('../ui/Microfono', () => ({ BotonMicrofono: () => null, unirDictado: (a: string, b: string) => `${a} ${b}` }));

import { Tareas } from './Tareas';

const base: Omit<Tarea, 'id' | 'titulo' | 'pide'> = {
  camaraId: 'cam-infra.pagina',
  hormiga: 'infraestructura',
  detalle: null,
  red: null,
  estado: 'pendiente',
  respuesta: null,
  actualizadaEn: '2026-12-12T07:00:00.000Z',
};

describe('Tareas del dueño', () => {
  it('la de fotos se sube ahí mismo (y se puede decir que ya se mandaron por la plática)', () => {
    const html = renderToStaticMarkup(<Tareas tareas={[{ ...base, id: 't1', titulo: 'Mándame 3 o 4 fotos de tus pasteles', pide: null }]} />);
    expect(html).toContain('Subir fotos');
    expect(html).toContain('type="file"');
    expect(html).toContain('Ya te las mandé por la plática');
    expect(html).not.toContain('Ya lo hice');
  });

  it('la que pide un dato dice "Escribirlo"; la de una cuenta, "Ya lo hice"', () => {
    const html = renderToStaticMarkup(
      <Tareas
        tareas={[
          { ...base, id: 't2', titulo: 'Pásanos tus precios', pide: 'texto' },
          { ...base, id: 't3', titulo: 'Abre tu cuenta de TikTok', pide: 'enlace', red: 'tiktok' },
        ]}
      />,
    );
    expect(html).toContain('Escribirlo');
    expect(html).toContain('Ya lo hice');
    expect(html).not.toContain('Subir fotos');
    expect(html).toContain('2 por hacer');
  });
});
