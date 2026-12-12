import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { RAMAS, type EstadoNegocio } from '../../../shared/contrato';
import { ALERTAS_DEMO, ASESOR_DEMO, COMPETIDORES_DEMO, NEGOCIO_DEMO, camarasDemo, entregableDemo } from '../../../shared/ejemplo';
import { balance, fraseBalance, ventaja } from './competencia';
import { HUELLA_SCRIPT, SCRIPT_IMPRIMIR, armarPaginaResumen, enlaceSeguro, esc } from './pagina';
import { diasQueFaltan, enlaceGoogle, enlaceOutlook, fechaRevision, normalizarFecha } from './seguimiento';

/* ───────────── Competencia ───────────── */

describe('aquí te gana / aquí le ganas', () => {
  it('sí contra no', () => {
    expect(ventaja({ aspecto: 'Página', ellos: 'Sí, con galería', tu: 'No' })).toBe('ellos');
    expect(ventaja({ aspecto: 'Ficha de Google', ellos: 'No tiene', tu: 'Sí, incompleta' })).toBe('tu');
  });
  it('lo que ya está hecho cuenta como "en cuanto lo apruebes", nunca como ya ganado', () => {
    expect(ventaja({ aspecto: 'Cotizador', ellos: 'No', tu: 'En camino' })).toBe('pronto');
    expect(ventaja({ aspecto: 'Página', ellos: 'Sí, con galería', tu: 'En camino' })).toBe('ellos');
  });
  it('números: más es mejor; "hace N días": menos es mejor', () => {
    expect(ventaja({ aspecto: 'Reseñas en Google', ellos: '4.4 ★ (180)', tu: '4.6 ★ (23)' })).toBe('tu');
    expect(ventaja({ aspecto: 'Seguidores en Instagram', ellos: '8,900', tu: '1,240' })).toBe('ellos');
    expect(ventaja({ aspecto: 'Última publicación', ellos: 'Hace 2 días', tu: 'Hace 47 días' })).toBe('ellos');
  });
  it('si no se puede saber, no dice nada', () => {
    expect(ventaja({ aspecto: 'Reseñas', ellos: '4.4', tu: 'Sin dato' })).toBeNull();
    expect(ventaja({ aspecto: 'Precio del pastel', ellos: '$450', tu: '$500' })).toBeNull();
    expect(ventaja({ aspecto: 'Última publicación', ellos: 'Hace 2 semanas', tu: 'Hace 10 días' })).toBeNull();
    expect(ventaja({ aspecto: 'Estilo', ellos: 'Moderno', tu: 'Clásico' })).toBeNull();
  });
  it('frase corta del balance', () => {
    expect(fraseBalance({ teGana: ['a', 'b'], leGanas: ['c'], pronto: [] })).toBe('En lo que pudimos comparar, te gana en 2 y le ganas en 1.');
    expect(fraseBalance({ teGana: ['a'], leGanas: [], pronto: ['x'] })).toBe('En lo que pudimos comparar, te gana en 1; le vas a ganar en 1 en cuanto apruebes lo que ya está hecho.');
    expect(fraseBalance({ teGana: [], leGanas: ['c'], pronto: ['x', 'y'] })).toBe('En lo que pudimos comparar, le ganas en 1; en 2 más le vas a ganar en cuanto apruebes lo que ya está hecho.');
    expect(fraseBalance({ teGana: [], leGanas: [], pronto: [] })).toBeNull();
  });
  it('balance por competidor con los datos de la demostración', () => {
    const b = balance(COMPETIDORES_DEMO[0]!);
    expect(b.teGana.length).toBe(2);
    expect(b.teGana[0]).toBe('Página');
    expect(b.leGanas).toEqual(['Reseñas en Google']);
  });
});

/* ───────────── Próxima revisión ───────────── */

describe('próxima revisión', () => {
  const hoy = new Date(2026, 11, 11);
  it('7, 15 días y un mes', () => {
    expect(fechaRevision(hoy, 7)).toBe('2026-12-18');
    expect(fechaRevision(hoy, 15)).toBe('2026-12-26');
    expect(fechaRevision(hoy, 30)).toBe('2027-01-11');
    expect(fechaRevision(new Date(2027, 0, 31), 30)).toBe('2027-02-28');
  });
  it('normaliza y cuenta los días', () => {
    expect(normalizarFecha('2026-12-18T00:00:00Z')).toBe('2026-12-18');
    expect(normalizarFecha('2026-02-31')).toBeNull();
    expect(normalizarFecha('mañana')).toBeNull();
    expect(diasQueFaltan('2026-12-18', hoy)).toBe(7);
  });
  it('enlaces de calendario de día completo', () => {
    const g = new URL(enlaceGoogle({ negocio: 'Dulce & Lupita', fecha: '2026-12-31', liga: null }));
    expect(g.hostname).toBe('calendar.google.com');
    expect(g.searchParams.get('dates')).toBe('20261231/20270101');
    expect(g.searchParams.get('text')).toContain('Dulce & Lupita');
    const o = new URL(enlaceOutlook({ negocio: 'X', fecha: '2026-12-18', liga: 'https://deskant.mx/?n=abc' }));
    expect(o.searchParams.get('startdt')).toBe('2026-12-18');
    expect(o.searchParams.get('body')).toContain('https://deskant.mx/?n=abc');
  });
});

/* ───────────── La página descargable ───────────── */

function estadoDemo(): EstadoNegocio {
  const camaras = RAMAS.flatMap((r) => camarasDemo(r));
  const logo = entregableDemo('logo');
  const cam = camaras.find((c) => c.clave === 'marca.logo')!;
  cam.entregableId = logo.id;
  cam.estado = 'listo';
  cam.ordenAtaque = 1;
  logo.camaraId = cam.id;
  logo.estado = 'aprobado';
  logo.miniaturaUrl = '/f/mini/logo.png';
  return {
    negocio: { ...NEGOCIO_DEMO },
    puntaje: { antes: 62, ahora: 81, desglose: RAMAS.map((r) => ({ hormiga: r, antes: 50, ahora: 70 })), faltaRevisar: 1 },
    guia: null,
    hormigas: (['gerenta', ...RAMAS] as const).map((clave, i) => ({ clave, activada: true, motivo: null, estado: 'trabajando', progreso: 0.5, etiqueta: null, orden: i })),
    camaras,
    hallazgos: [],
    entregables: [logo],
    mensajes: [],
    actividad: {},
    activos: [],
    alertas: ALERTAS_DEMO,
    competidores: COMPETIDORES_DEMO,
    asesor: ASESOR_DEMO,
    tareas: [{ id: 't1', camaraId: 'x', hormiga: 'redes', titulo: 'Abre tu TikTok', detalle: null, red: 'tiktok', pide: 'enlace', estado: 'despues', respuesta: null, actualizadaEn: '' }],
    cierre: { texto: 'Vas muy bien.', contactoAsesor: { texto: 'Agenda con un asesor', url: 'https://puntoempresarios.mx/agenda' }, generadoEn: '2026-12-11T15:00:00Z' },
    ultimoEvento: 1,
  };
}

const url = (r: string | null | undefined) => (r ? (r.startsWith('/') ? `https://deskant.mx${r}` : r) : null);

describe('página del resumen', () => {
  it('la huella del botón de imprimir coincide con su código', () => {
    expect(`sha256-${createHash('sha256').update(SCRIPT_IMPRIMIR).digest('base64')}`).toBe(HUELLA_SCRIPT);
  });

  it('trae todo lo que pidió el dueño', () => {
    const e = estadoDemo();
    e.tareas[0]!.camaraId = e.camaras.find((c) => c.hormiga === 'redes')!.id;
    const html = armarPaginaResumen({ estado: e, generadoEn: new Date(2026, 11, 11), liga: 'https://deskant.mx/?n=secreto', proximaRevision: '2026-12-18', retratos: { marca: '<svg viewBox="0 0 16 16"><path d="M0 0h1v1z"/></svg>' }, url });
    expect(html).toContain('Imprimir o guardar como PDF');
    expect(html).toContain('@media print');
    expect(html).toContain('>62<');
    expect(html).toContain('>81<');
    expect(html).toContain('Lo que hizo cada hormiguita');
    expect(html).toContain('src="https://deskant.mx/f/mini/logo.png"');
    expect(html).toContain('Pídeselo a Marca');
    expect(html).toContain('Vuelve con <strong>Marca</strong>');
    expect(html).toContain('Abre tu TikTok · <em>Para después</em>');
    expect(html).toContain('Alertas de riesgo');
    expect(html).toContain('Cómo vas contra tu competencia');
    expect(html).toContain('Aquí te gana');
    expect(html).toContain('Aquí le ganas');
    expect(html).toContain('Esto lo ve un asesor');
    expect(html).toContain('href="https://puntoempresarios.mx/agenda"');
    expect(html).toContain('¿Qué sigue?');
    expect(html).toContain('https://deskant.mx/?n=secreto');
    expect(html).toContain('viernes 18 de diciembre');
    expect(html).toContain('<path d="M0 0h1v1z"/>');
    expect(html).not.toMatch(/fonts\.googleapis|<link /);
  });

  it('lo leído de internet es dato: se escapa y no se vuelve enlace peligroso', () => {
    const e = estadoDemo();
    e.negocio.nombre = '<script>alert(1)</script>';
    e.alertas = [{ id: 'a', tipo: 'cuenta_ajena', titulo: '<img src=x onerror=alert(1)>', texto: '"><b>hola</b>', fuenteUrl: 'javascript:alert(1)', camaraId: null }];
    e.competidores = [{ id: 'c', nombre: 'Rival</h3><script>x()</script>', url: 'data:text/html,hola', descripcion: 'a & b', comparativa: [{ aspecto: '<i>x</i>', ellos: 'Sí', tu: 'No' }], fuenteUrl: 'https://rival.mx/?a=1&b=2' }];
    e.cierre = { texto: '</p><iframe src=x>', contactoAsesor: { texto: 'Hablar', url: 'javascript:void(0)' }, generadoEn: '' };
    const html = armarPaginaResumen({ estado: e, generadoEn: new Date(), liga: null, proximaRevision: null, retratos: { redes: '<svg onload="x()"></svg>' }, url });
    const scripts = html.match(/<script>/g) ?? [];
    expect(scripts.length).toBe(1);
    expect(html).not.toContain('<img src=x');
    expect(html).not.toContain('<iframe');
    expect(html).not.toContain('javascript:');
    expect(html).not.toContain('data:text/html');
    expect(html).not.toContain('onload=');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('href="https://rival.mx/?a=1&amp;b=2"');
    // Sin contacto que sirva, no hay botón que no lleve a nada.
    expect(html).not.toContain('>Hablar<');
  });

  it('utilidades', () => {
    expect(esc(`<a href="x">'&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
    expect(enlaceSeguro(' https://a.mx/b ')).toBe('https://a.mx/b');
    expect(enlaceSeguro('JAVASCRIPT:alert(1)')).toBeNull();
    expect(enlaceSeguro('/f/x.png')).toBeNull();
  });
});
