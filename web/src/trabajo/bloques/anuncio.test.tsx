import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

// Copiar y Guardar hablan con la plataforma; aquí solo importa cómo se dibuja el anuncio.
vi.mock('../../ui/Copiar', () => ({ BotonCopiar: () => null }));
vi.mock('./basicos', () => ({ BotonGuardar: () => <span>Guardar imagen</span>, TituloBloque: () => null }));
vi.mock('../../ui/Imagen', () => ({ Imagen: () => <img alt="" /> }));

import { BloqueAnuncio } from './redes';

const comun = { tipo: 'anuncio' as const, titular: 'Pasteles de boda en Puebla', texto: 'Hechos a tu medida.', boton: 'Visitar página' };

describe('Anuncio', () => {
  it('en Google se ve como resultado de búsqueda: "Patrocinado", sin imagen ni avatar', () => {
    const html = renderToStaticMarkup(<BloqueAnuncio b={{ ...comun, plataforma: 'Búsqueda en Google', imagenUrl: '/f/x.png' }} negocio="Dulce Lupita" />);
    expect(html).toContain('Patrocinado');
    expect(html).toContain('anuncio--google');
    expect(html).not.toContain('anuncio__avatar');
    expect(html).not.toContain('<img');
    expect(html).not.toContain('Guardar imagen');
  });

  it('en Instagram y Facebook sigue como publicación, con su imagen', () => {
    const html = renderToStaticMarkup(<BloqueAnuncio b={{ ...comun, plataforma: 'Instagram y Facebook', imagenUrl: '/f/x.png' }} negocio="Dulce Lupita" />);
    expect(html).not.toContain('Patrocinado');
    expect(html).toContain('anuncio__avatar');
    expect(html).toContain('<img');
    expect(html).toContain('Guardar imagen');
  });
});
