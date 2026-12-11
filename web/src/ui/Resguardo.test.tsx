import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Resguardo } from './Resguardo';

describe('red de seguridad (H-20)', () => {
  it('si algo falla al dibujarse, avisa en palabras del dueño y ofrece intentar de nuevo', () => {
    expect(Resguardo.getDerivedStateFromError()).toEqual({ fallo: true });
    const r = new Resguardo({ children: <p>contenido</p>, que: 'esta ficha' });
    r.state = { fallo: true, intentos: 0 };
    const html = renderToStaticMarkup(<>{r.render()}</>);
    expect(html).toContain('No pudimos mostrar esta ficha.');
    expect(html).toContain('Lo demás sigue igual.');
    expect(html).toContain('Intentar de nuevo');
    expect(html).not.toContain('contenido');
    expect(html).not.toMatch(/error|bug|render|undefined/i);
  });

  it('el aviso grande (toda la app) dice que el trabajo está guardado', () => {
    const r = new Resguardo({ children: null, tamano: 'grande' });
    r.state = { fallo: true, intentos: 0 };
    const html = renderToStaticMarkup(<>{r.render()}</>);
    expect(html).toContain('Algo no se pudo mostrar bien.');
    expect(html).toContain('Tu trabajo está guardado.');
  });

  it('sin falla deja ver lo de adentro tal cual', () => {
    expect(renderToStaticMarkup(<Resguardo que="esta parte"><p>hola</p></Resguardo>)).toBe('<p>hola</p>');
  });
});
