/**
 * Pruebas de los lectores (sin red). Carril C.
 *   npx vitest run server/herramientas
 */
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { describe, expect, it, vi } from 'vitest';
import { fichaCoincide, mapearFacebook, mapearFicha, mapearInstagram, mapearTiktok, usuarioDeUrl, leerPerfil, leerFichaGoogle } from './apify';
import { zlibSync } from 'fflate';
import { coloresDeCss, coloresDeImagen, contraste, decodificarPng, esColorDeMarca, medidasDeImagen, nombreColor } from './colores';
import { dominioRegistrable, interpretarRdap, interpretarWhoisMx, limpiarDominio } from './dominio';
import { analizarHtml, clasificarRed, coloresDePagina, direccionEnTexto, esSubdominioGratis, horarioEnTexto, leerContacto, leerPagina, nombreTipografia, normalizarWhatsapp } from './pagina';
import { fechaCorta, normalizarDireccion, traer } from './red';
import { correosEnTexto, diasDesde, fechaLarga, haceCuanto, parecido, telefonoMx, telefonosEnTexto } from './texto';
import { interpretarPerfilPublico, revisarUsuario, usuarioValido } from './usuario';

const HTML = `<!doctype html><html lang="es"><head>
<meta charset="utf-8"><title>Dulce Lupita · Pasteles de boda en Puebla</title>
<meta name="description" content="Pasteles de boda hechos a tu medida en Puebla.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#d9467a">
<meta property="og:image" content="/img/portada.jpg">
<link rel="apple-touch-icon" href="/icono-180.png">
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700&family=Nunito&display=swap" rel="stylesheet">
<style>:root{--color-primario:#D9467A;--acento:#C9973F} body{color:#3a1226;background:#fff4ec} .btn{background:#d9467a}</style>
<script type="application/ld+json">{"@context":"https://schema.org","@type":"Bakery","name":"Dulce Lupita","telephone":"+52 222 765 4321",
"address":{"@type":"PostalAddress","streetAddress":"Av. Juárez 123","addressLocality":"Puebla","addressRegion":"Pue."},
"openingHours":["Mo-Fr 09:00-19:00"],"sameAs":["https://www.tiktok.com/@dulcelupita"],"logo":"https://dulcelupita.mx/logo.svg"}</script>
<meta name="generator" content="WordPress 6.6">
</head><body><header><img class="site-logo" src="/logo.png" alt="Dulce Lupita"></header>
<main><h1>Pasteles que cuentan tu historia</h1><p>Cotiza tu pastel de boda. Desde $1,200.</p>
<p>Llámanos al (222) 123-4567 o escríbenos a hola@dulcelupita.mx</p>
<a href="https://wa.me/5212221234567?text=Hola">WhatsApp</a>
<a href="https://www.instagram.com/dulcelupita/?hl=es">IG</a>
<a href="https://www.instagram.com/p/ABC123/">Una foto</a>
<a href="https://www.facebook.com/sharer/sharer.php?u=x">Compartir</a>
<a href="https://facebook.com/DulceLupitaPasteles/">FB</a>
<a href="tel:+522227654321">Llamar</a>
<a href="https://g.page/r/CQx1/review">Déjanos tu reseña</a>
<iframe src="https://www.google.com/maps/embed?pb=xyz"></iframe>
<form><input name="nombre"><button>Enviar</button></form>
<a href="/aviso-de-privacidad">Aviso de privacidad</a></main></body></html>`;

describe('texto', () => {
  it('normaliza teléfonos de México', () => {
    expect(telefonoMx('+52 1 222 123 4567')).toBe('2221234567');
    expect(telefonoMx('(55) 1234-5678')).toBe('5512345678');
    expect(telefonoMx('1234')).toBeNull();
    expect(telefonoMx('0000000000')).toBeNull();
    expect(telefonosEnTexto('Tel. 222 123 4567 · Cel: +52 55 1234 5678 · Folio 20261211')).toEqual(['2221234567', '5512345678']);
  });
  it('encuentra correos sin basura', () => {
    expect(correosEnTexto('hola@dulce.mx, logo@2x.png, x@sentry.io')).toEqual(['hola@dulce.mx']);
  });
  it('mide parecido y días', () => {
    expect(parecido('Dulce Lupita', 'Dulce Lupita Pastelería')).toBeGreaterThan(0.6);
    expect(parecido('Dulce Lupita', 'Panadería La Espiga')).toBe(0);
    expect(diasDesde('2026-12-01T00:00:00Z', new Date('2026-12-11T00:00:00Z'))).toBe(10);
  });
  it('H-33: dice cuánto hace como lo diría una persona', () => {
    const casos: [number, string][] = [
      [0, 'hoy'], [1, 'ayer'], [5, 'hace 5 días'], [20, 'hace 2 semanas'], [45, 'hace más de un mes'], [130, 'hace más de 4 meses'],
      [340, 'hace casi un año'], [400, 'hace más de un año'], [600, 'hace más de un año y medio'], [800, 'hace más de 2 años'],
      [1321, 'hace más de 3 años y medio'], [1445, 'hace más de 3 años y medio'],
    ];
    for (const [dias, texto] of casos) expect(haceCuanto(dias), String(dias)).toBe(texto);
  });
  it('las fechas de las citas van en hora de México (el servidor corre en UTC)', () => {
    // 21:20 del 11 de diciembre en México = 03:20 del 12 en UTC.
    expect(fechaLarga('2026-12-12T03:20:00Z')).toBe('11 de diciembre de 2026');
    expect(fechaCorta(new Date('2026-12-12T03:20:00Z'))).toBe('11 dic 2026');
    expect(fechaLarga('2026-12-12T07:00:00Z')).toBe('12 de diciembre de 2026');
    expect(fechaCorta('2027-01-01T05:59:00Z')).toBe('31 dic 2026');
    expect(fechaLarga('2026-03-15T12:00:00Z')).toBe('15 de marzo de 2026');
  });
});

describe('colores', () => {
  it('lee colores de CSS y distingue los de marca', () => {
    const c = coloresDeCss(':root{--color-primario:#D9467A} a{color:#d9467a} body{background:#ffffff;color:rgb(20,20,20)}');
    expect(c[0].hex).toBe('#D9467A');
    expect(esColorDeMarca('#D9467A')).toBe(true);
    expect(esColorDeMarca('#FFFFFF')).toBe(false);
    expect(esColorDeMarca('#777777')).toBe(false);
    expect(contraste('#000000', '#FFFFFF')).toBeCloseTo(21, 0);
  });
  it('usa la paleta del tema de Wix y no confunde los colores de la plataforma con los de la marca', () => {
    const css = ':root{--color_11:255,255,255;--color_18:185,152,103;--color_19:230,222,214} a{color:#116DFF} .b{background:#116dff} .w{color:#25D366}';
    const c = coloresDeCss(css).map((x) => x.hex);
    expect(c[0]).toBe('#B99867');
    expect(c).not.toContain('#116DFF');
    expect(c).not.toContain('#25D366');
    expect(coloresDePagina(null, css)).toEqual(['#B99867', '#E6DED6']);
  });
});

/** PNG de 2×2 (RGBA) con una fila sin filtro y otra con filtro "arriba". */
function pngDePrueba(): Uint8Array {
  const fila1 = [0, 213, 0, 24, 255, 213, 0, 24, 255];
  // Fila 2 = rojo y dorado, guardada como diferencia contra la fila 1 (filtro 2).
  const f2 = [213, 0, 24, 255, 215, 183, 113, 255];
  const fila2 = [2, ...f2.map((v, i) => (v - fila1[1 + i] + 256) & 0xff)];
  const trozo = (tipo: string, datos: Uint8Array) => {
    const t = new Uint8Array(12 + datos.length);
    const v = new DataView(t.buffer);
    v.setUint32(0, datos.length);
    for (let i = 0; i < 4; i++) t[4 + i] = tipo.charCodeAt(i);
    t.set(datos, 8);
    return t;
  };
  const ihdr = new Uint8Array(13);
  new DataView(ihdr.buffer).setUint32(0, 2);
  new DataView(ihdr.buffer).setUint32(4, 2);
  ihdr.set([8, 6, 0, 0, 0], 8);
  const partes = [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), trozo('IHDR', ihdr), trozo('IDAT', zlibSync(new Uint8Array([...fila1, ...fila2]))), trozo('IEND', new Uint8Array(0))];
  const todo = new Uint8Array(partes.reduce((a, p) => a + p.length, 0));
  let i = 0;
  for (const p of partes) {
    todo.set(p, i);
    i += p.length;
  }
  return todo;
}

describe('colores de logos', () => {
  it('lee un PNG (con filtros) y sus medidas', () => {
    const png = pngDePrueba();
    const img = decodificarPng(png)!;
    expect([img.width, img.height]).toEqual([2, 2]);
    expect([...img.data.subarray(8, 12)]).toEqual([213, 0, 24, 255]);
    expect([...img.data.subarray(12, 16)]).toEqual([215, 183, 113, 255]);
    expect(medidasDeImagen(png)).toEqual({ ancho: 2, alto: 2, formato: 'png' });
    expect(coloresDeImagen(png, 'image/png')!.map((c) => nombreColor(c.hex))).toEqual(expect.arrayContaining(['rojo', 'dorado']));
  });
  it('lee los colores de un SVG y nombra colores en palabras sencillas', () => {
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><path fill="#D50018" d="M0 0h1v1z"/><path fill="#D50018" d="M1 0h1v1z"/><circle style="fill:#D7B771"/></svg>');
    expect(coloresDeImagen(svg, 'image/svg+xml')!.map((c) => c.hex)).toEqual(['#D50018', '#D7B771']);
    expect(['#D50018', '#D7B771', '#4FC1F0', '#E6DED6', '#0B2545', '#C2185B', '#FFFFFF', '#222222'].map(nombreColor)).toEqual(['rojo', 'dorado', 'azul cielo', 'crema', 'azul marino', 'fucsia', 'blanco', 'gris oscuro']);
  });
});

describe('página', () => {
  const a = analizarHtml(HTML, 'https://dulcelupita.mx/');
  it('saca título, descripción, vista móvil y textos', () => {
    expect(a.titulo).toBe('Dulce Lupita · Pasteles de boda en Puebla');
    expect(a.descripcion).toBe('Pasteles de boda hechos a tu medida en Puebla.');
    expect(a.vistaMovil).toBe(true);
    expect(a.h1).toEqual(['Pasteles que cuentan tu historia']);
    expect(a.textoPrincipal).toContain('Cotiza tu pastel');
  });
  it('saca contacto, redes, mapas y reseñas', () => {
    expect(a.telefonos).toContain('222 765 4321');
    expect(a.telefonos).toContain('222 123 4567');
    expect(a.whatsapp).toBe('https://wa.me/522221234567');
    expect(a.correos).toEqual(['hola@dulcelupita.mx']);
    expect(a.redes).toEqual(['https://www.instagram.com/dulcelupita/', 'https://www.facebook.com/DulceLupitaPasteles', 'https://www.tiktok.com/@dulcelupita']);
    expect(a.mapas.length).toBe(1);
    expect(a.enlaceResenas).toBe('https://g.page/r/CQx1/review');
  });
  it('saca logo, plataforma, señales y datos del negocio', () => {
    expect(a.logoUrl).toBe('https://dulcelupita.mx/logo.svg');
    expect(a.imagenPrincipal).toBe('https://dulcelupita.mx/img/portada.jpg');
    expect(a.plataforma).toBe('WordPress');
    expect(a.tipografias.slice(0, 2)).toEqual(['Playfair Display', 'Nunito']);
    expect(a.senales).toMatchObject({ cotiza: true, precios: true, tienda: false, enConstruccion: false, avisoPrivacidad: true });
    expect(a.formularios).toBe(1);
    expect(a.datosNegocio).toMatchObject({ tipo: 'Bakery', nombre: 'Dulce Lupita', telefono: '222 765 4321', direccion: 'Av. Juárez 123, Puebla, Pue.' });
    expect(coloresDePagina(a.temaColor, a.cssEnLinea)[0]).toBe('#D9467A');
  });
  it('limpia nombres de tipografías y no toma el icono de la plataforma como logo', () => {
    expect(nombreTipografia('futura-lt-w01')).toBe('Futura');
    expect(nombreTipografia('din-next-w01')).toBe('Din Next');
    expect(nombreTipografia('dinneuzeitgroteskltw01-_812426')).toBe('Dinneuzeitgrotesk');
    expect(nombreTipografia('Playfair Display')).toBe('Playfair Display');
    const wix = analizarHtml('<html><head><title>Hola</title><link rel="icon" href="https://www.wix.com/favicon.ico"><link rel="apple-touch-icon" href="https://static.parastorage.com/client/pfavico.ico"></head><body><h1>Hola</h1></body></html>', 'https://ejemplo.mx/');
    expect(wix.icono).toBeNull();
    expect(wix.logoUrl).toBeNull();
    const propio = analizarHtml('<html><head><link rel="apple-touch-icon" href="/img/icono-180.png"></head><body></body></html>', 'https://ejemplo.mx/');
    expect(propio.icono).toBe('https://ejemplo.mx/img/icono-180.png');
  });
  it('ve el píxel de Meta y la etiqueta de Google Ads (no el código comentado) y no toma cuentas de plantilla', () => {
    const con = analizarHtml(`<html><head><script>fbq('init', '1886295034871644');</script><script>gtag('config', 'AW-123456789');</script></head><body><a href="https://www.facebook.com/wix">f</a><a href="https://www.instagram.com/dulcelupita/">i</a></body></html>`, 'https://ejemplo.mx/');
    expect(con.senales.pixelMeta).toBe(true);
    expect(con.senales.etiquetaGoogleAds).toBe(true);
    expect(con.redes).toEqual(['https://www.instagram.com/dulcelupita/']);
    const comentado = analizarHtml(`<html><head><!-- <script>fbq('init', '1886295034871644');</script> --></head><body></body></html>`, 'https://ejemplo.mx/');
    expect(comentado.senales.pixelMeta).toBe(false);
    expect(comentado.senales.etiquetaGoogleAds).toBe(false);
  });
  it('clasifica enlaces y WhatsApp', () => {
    expect(clasificarRed('https://www.instagram.com/reel/xyz/')).toBeNull();
    expect(clasificarRed('https://m.facebook.com/profile.php?id=123')).toEqual({ red: 'facebook', url: 'https://www.facebook.com/profile.php?id=123' });
    expect(clasificarRed('https://twitter.com/intent/tweet?text=x')).toBeNull();
    expect(normalizarWhatsapp('https://api.whatsapp.com/send?phone=522221234567&text=hola')).toBe('https://wa.me/522221234567');
    expect(normalizarWhatsapp('https://example.com')).toBeNull();
    expect(esSubdominioGratis('dulcelupita.wixsite.com')).toBe(true);
    expect(esSubdominioGratis('dulcelupita.mx')).toBe(false);
  });
  it('detecta páginas en construcción o estacionadas', () => {
    expect(analizarHtml('<title>Próximamente</title><body><h1>Sitio en construcción</h1></body>', 'https://x.mx/').senales.enConstruccion).toBe(true);
    expect(analizarHtml('<title>dulce.mx</title><body>This domain is for sale!</body>', 'https://x.mx/').senales.enConstruccion).toBe(true);
  });
});

describe('red', () => {
  it('normaliza direcciones y no abre direcciones internas', async () => {
    expect(normalizarDireccion('dulcelupita.mx')).toBe('https://dulcelupita.mx/');
    expect(normalizarDireccion('javascript:alert(1)')).toBeNull();
    const r = await traer('http://127.0.0.1:9/');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.motivo).toBe('direccion_privada');
    const r2 = await traer('http://169.254.169.254/latest/meta-data');
    expect(r2.ok).toBe(false);
  });

  it('lee una página servida localmente (con permiso de prueba)', async () => {
    const servidor = createServer((req, res) => {
      if (req.url === '/') {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        res.end(HTML);
      } else {
        res.writeHead(404);
        res.end();
      }
    });
    await new Promise<void>((r) => servidor.listen(0, '127.0.0.1', r));
    const { port } = servidor.address() as AddressInfo;
    try {
      const l = await leerPagina(`http://127.0.0.1:${port}/`, { velocidad: false, permitirInternas: true });
      expect(l.abre).toBe(true);
      expect(l.https).toBe(false);
      expect(l.titulo).toContain('Dulce Lupita');
      expect(l.pesoKb).toBeGreaterThanOrEqual(1);
      expect(l.colores[0]).toBe('#D9467A');
      expect(l.velocidadMovil).toBeNull();
      const no = await leerPagina(`http://127.0.0.1:${port}/no-existe`, { velocidad: false, permitirInternas: true });
      expect(no.abre).toBe(false);
      expect(no.motivo).toContain('404');
    } finally {
      servidor.close();
    }
  });

  it('lee también su página de contacto: WhatsApp, teléfonos, correo, redes, dirección y horario', async () => {
    const PORTADA = `<!doctype html><html><head><title>Taller Bravo</title></head><body>
<nav><a href="/">Inicio</a> <a href="/servicios">Servicios</a> <a href="/contacto">Contacto</a></nav>
<h1>Taller Bravo</h1><p>Afinación y frenos.</p>
<a href="https://wa.me/5214421234567?text=Hola">Escríbenos</a>
<a href="https://www.instagram.com/tallerbravo/">IG</a></body></html>`;
    const CONTACTO = `<!doctype html><html><head><title>Contacto · Taller Bravo</title></head><body>
<h2>Contáctanos</h2>
<p>Teléfono: <a href="tel:+524427654321">442 765 4321</a></p>
<p>WhatsApp: 442 123 4567</p>
<p>Correo: <a href="mailto:hola@tallerbravo.mx">hola@tallerbravo.mx</a></p>
<p>Dirección:</p><p>Av. Constituyentes 120, Col. Centro, C.P. 76000, Querétaro</p>
<p>Horario: Lunes a viernes de 9:00 a 18:00</p><p>Sábado 9:00 - 14:00</p><p>Domingo: cerrado</p>
<a href="https://www.facebook.com/tallerbravoqro">Facebook</a>
<a href="https://www.facebook.com/wix">Hecho con Wix</a>
<p>© 2026 Taller Bravo. Todos los derechos reservados. Aviso de privacidad.</p></body></html>`;
    const servidor = createServer((req, res) => {
      const html = req.url === '/' ? PORTADA : req.url === '/contacto' ? CONTACTO : null;
      if (!html) {
        res.writeHead(404);
        res.end();
        return;
      }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(html);
    });
    await new Promise<void>((r) => servidor.listen(0, '127.0.0.1', r));
    const { port } = servidor.address() as AddressInfo;
    try {
      const l = await leerPagina(`http://127.0.0.1:${port}/`, { velocidad: false, permitirInternas: true });
      expect(l.contacto?.paginas).toEqual([`http://127.0.0.1:${port}/`, `http://127.0.0.1:${port}/contacto`]);
      expect(l.contacto?.whatsapp).toEqual(['https://wa.me/524421234567']);
      expect(l.contacto?.telefonos).toEqual([
        { numero: '442 765 4321', whatsapp: false, llamadas: true },
        { numero: '442 123 4567', whatsapp: true, llamadas: false },
      ]);
      expect(l.contacto?.correos).toEqual(['hola@tallerbravo.mx']);
      expect(l.contacto?.redes).toEqual([
        { red: 'instagram', url: 'https://www.instagram.com/tallerbravo/' },
        { red: 'facebook', url: 'https://www.facebook.com/tallerbravoqro' },
      ]);
      expect(l.contacto?.direccion).toBe('Av. Constituyentes 120, Col. Centro, C.P. 76000, Querétaro');
      expect(l.contacto?.horario).toEqual(['Lunes a viernes de 9:00 a 18:00', 'Sábado 9:00 - 14:00', 'Domingo: cerrado']);
      // Lo de su página de contacto también queda en la lectura de siempre.
      expect(l.telefonos).toContain('442 765 4321');
      expect(l.correos).toContain('hola@tallerbravo.mx');
      expect(l.redes).toContain('https://www.facebook.com/tallerbravoqro');
      const solo = await leerContacto(`http://127.0.0.1:${port}/`, { permitirInternas: true });
      expect(solo.abre).toBe(true);
      expect(solo.direccion).toContain('Av. Constituyentes 120');
      const no = await leerContacto(`http://127.0.0.1:${port}/no-existe`, { permitirInternas: true });
      expect(no.abre).toBe(false);
    } finally {
      servidor.close();
    }
  });

  it('dirección y horario escritos en la página, sin confundirlos con otra cosa', () => {
    expect(direccionEnTexto('Inicio\nUbicación: Calle 5 de Mayo 45, Centro, Puebla\nPedidos')).toBe('Calle 5 de Mayo 45, Centro, Puebla');
    expect(direccionEnTexto('Envíos a todo México\n© 2026 Calle Falsa 123, Col. Centro')).toBeNull();
    expect(direccionEnTexto('Pasteles de 3 pisos para tu boda')).toBeNull();
    expect(horarioEnTexto('Abierto: Lun a Sáb 10am - 8pm\nTe esperamos')).toEqual(['Lun a Sáb 10am - 8pm']);
    expect(horarioEnTexto('Lunes 5 de mayo lanzamos sabores nuevos')).toEqual([]);
  });

  it('nunca se queda esperando: corta a tiempo aunque el servidor se quede callado a medias', async () => {
    const servidor = createServer((_req, res) => {
      res.writeHead(200, { 'content-type': 'text/html' });
      res.write('<html><body>empieza'); // …y nunca termina.
    });
    await new Promise<void>((r) => servidor.listen(0, '127.0.0.1', r));
    const { port } = servidor.address() as AddressInfo;
    try {
      const t0 = Date.now();
      const r = await traer(`http://127.0.0.1:${port}/`, { tiempoMs: 300, permitirInternas: true });
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.motivo).toBe('tiempo');
      expect(Date.now() - t0).toBeLessThan(2_800);
    } finally {
      servidor.closeAllConnections();
      servidor.close();
    }
  });

  it('tope duro: contesta "no respondió a tiempo" aunque la conexión ignore la señal de corte', async () => {
    vi.stubGlobal('fetch', () => new Promise(() => undefined));
    try {
      const t0 = Date.now();
      const r = await traer('http://127.0.0.1:1/', { tiempoMs: 100, permitirInternas: true });
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.motivo).toBe('tiempo');
      expect(Date.now() - t0).toBeGreaterThanOrEqual(1_900);
      expect(Date.now() - t0).toBeLessThan(4_000);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('dominio', () => {
  it('limpia y saca el dominio registrable', () => {
    expect(limpiarDominio('https://www.Dulce-Lupita.com.mx/menu')).toBe('dulce-lupita.com.mx');
    expect(dominioRegistrable('tienda.dulcelupita.com.mx')).toBe('dulcelupita.com.mx');
    expect(dominioRegistrable('blog.ejemplo.com')).toBe('ejemplo.com');
    expect(limpiarDominio('no es dominio')).toBeNull();
  });
  it('interpreta WHOIS de NIC México y RDAP', () => {
    expect(interpretarWhoisMx('No_Se_Encontro_El_Objeto/Object_Not_Found').estado).toBe('parece_libre');
    const w = interpretarWhoisMx('Domain Name: x.com.mx\nCreated On: 2003-02-24\nExpiration Date: 2027-02-23\nRegistrar: Akky\n\nRegistrant:\n   Name:  Lupita Pérez\n   City: Puebla');
    expect(w).toMatchObject({ estado: 'ocupado', registrador: 'Akky', titular: 'Lupita Pérez', creado: '2003-02-24', vence: '2027-02-23' });
    const r = interpretarRdap({ events: [{ eventAction: 'registration', eventDate: '2020-01-02T00:00:00Z' }, { eventAction: 'expiration', eventDate: '2027-01-02T00:00:00Z' }], entities: [{ roles: ['registrar'], vcardArray: ['vcard', [['fn', {}, 'text', 'GoDaddy.com, LLC']]] }] });
    expect(r).toMatchObject({ registrador: 'GoDaddy.com, LLC', creado: '2020-01-02', vence: '2027-01-02', titular: null });
  });
});

describe('usuario', () => {
  it('valida usuarios e interpreta páginas públicas', () => {
    expect(usuarioValido('instagram', 'dulce.lupita')).toBe(true);
    expect(usuarioValido('x', 'nombre_demasiado_largo_para_x')).toBe(false);
    expect(interpretarPerfilPublico('youtube', 'x', 404, '')).toBe('parece_libre');
    expect(interpretarPerfilPublico('x', 'natgeo', 200, '<meta property="og:title" content="National Geographic (@NatGeo) en X"/>')).toBe('ocupado');
    expect(interpretarPerfilPublico('instagram', 'x', 200, '')).toBe('no_pude_confirmar');
  });
  it('sin token, Instagram queda en no_pude_confirmar (sin inventar)', async () => {
    const antes = process.env.APIFY_TOKEN;
    delete process.env.APIFY_TOKEN;
    try {
      const r = await revisarUsuario('instagram', '@dulce.lupita');
      expect(r).toMatchObject({ red: 'instagram', usuario: 'dulce.lupita', estado: 'no_pude_confirmar', url: 'https://www.instagram.com/dulce.lupita' });
    } finally {
      if (antes !== undefined) process.env.APIFY_TOKEN = antes;
    }
  });
});

describe('apify (formas)', () => {
  it('sin token devuelve null', async () => {
    const antes = process.env.APIFY_TOKEN;
    delete process.env.APIFY_TOKEN;
    try {
      expect(await leerPerfil('instagram', 'https://www.instagram.com/dulce/')).toBeNull();
      expect(await leerFichaGoogle({ nombre: 'Dulce Lupita', ciudad: 'Puebla' })).toBeNull();
    } finally {
      if (antes !== undefined) process.env.APIFY_TOKEN = antes;
    }
  });
  it('H-36: reconoce una corrida que se pasó de tiempo y su identificador (para rescatar lo ya leído)', async () => {
    const { corridaVencida } = await import('./apify');
    expect(corridaVencida('run-failed Actor run did not succeed (run ID: 55uatRrZib4xbZs, status: TIMED-OUT)')).toEqual({ vencida: true, corrida: '55uatRrZib4xbZs' });
    expect(corridaVencida('run-failed Actor run did not succeed (run ID: 55uatRrZib4xbZs, status: FAILED)')).toEqual({ vencida: false, corrida: null });
    expect(corridaVencida('estado 408 ')).toEqual({ vencida: false, corrida: null });
    expect(corridaVencida('run-timeout-exceeded The run timed out')).toEqual({ vencida: true, corrida: null });
  });
  it('saca el usuario de un enlace', () => {
    expect(usuarioDeUrl('instagram', 'https://www.instagram.com/dulce.lupita/?hl=es')).toBe('dulce.lupita');
    expect(usuarioDeUrl('tiktok', 'https://www.tiktok.com/@dulcelupita?lang=es')).toBe('dulcelupita');
    expect(usuarioDeUrl('facebook', 'https://www.facebook.com/profile.php?id=1000')).toBe('1000');
  });
  it('mapea Instagram', () => {
    const l = mapearInstagram({
      username: 'dulce', fullName: 'Dulce', biography: 'Pasteles', followersCount: 1240, postsCount: 80, highlightReelCount: 2, externalUrl: 'https://wa.me/522221234567',
      latestPosts: [
        { type: 'Image', caption: 'Fijada vieja', timestamp: '2025-01-01T00:00:00Z', url: 'https://www.instagram.com/p/A/', likesCount: 5, isPinned: true, displayUrl: 'https://cdn/x.jpg' },
        { type: 'Video', productType: 'clips', caption: 'Reel', timestamp: '2026-11-30T10:00:00Z', url: 'https://www.instagram.com/p/B/', likesCount: -1 },
        { type: 'Sidecar', caption: 'Carrusel', timestamp: '2026-11-20T10:00:00Z', url: 'https://www.instagram.com/p/C/', likesCount: 30 },
      ],
    });
    expect(l).toMatchObject({ red: 'instagram', usuario: 'dulce', seguidores: 1240, enlace: 'https://wa.me/522221234567', destacadas: 2, videos: 1, publicacionesLeidas: true });
    expect(l?.ultimaPublicacion).toBe('2026-11-30T10:00:00.000Z');
    expect(l?.publicaciones[0].meGusta).toBeNull();
    expect(mapearInstagram({ error: 'not_found' })).toBeNull();
  });
  it('mapea Facebook, TikTok y Google Maps', () => {
    const fb = mapearFacebook({ title: 'Dulce Lupita Pasteles', pageUrl: 'https://www.facebook.com/dulce', likes: 800, followers: 860, phone: '222 123 4567', intro: 'Repostería fina' }, [{ url: 'https://www.facebook.com/dulce/posts/1', time: '2026-07-02T12:00:00Z', text: 'Hola' }], 'https://www.facebook.com/dulce');
    expect(fb).toMatchObject({ nombre: 'Dulce Lupita Pasteles', seguidores: 860, telefono: '222 123 4567', ultimaPublicacion: '2026-07-02T12:00:00.000Z' });
    const sinPosts = mapearFacebook({ title: 'X' }, null, 'https://www.facebook.com/x');
    expect(sinPosts?.publicacionesLeidas).toBe(false);
    const tt = mapearTiktok([{ authorMeta: { name: 'dulce', nickName: 'Dulce', fans: 50, video: 3, signature: 'Pasteles' }, createTimeISO: '2026-12-01T00:00:00.000Z', webVideoUrl: 'https://www.tiktok.com/@dulce/video/1', diggCount: 10 }]);
    expect(tt).toMatchObject({ usuario: 'dulce', seguidores: 50, totalPublicaciones: 3, ultimaPublicacion: '2026-12-01T00:00:00.000Z' });
    const f = mapearFicha({
      title: 'Dulce Lupita Pastelería', categoryName: 'Pastelería', address: 'Av. Juárez 123, Puebla', phone: '222 765 4321', totalScore: 4.6, reviewsCount: 23, imagesCount: 4,
      placeId: 'ChIJ123', url: 'https://www.google.com/maps/place/x', openingHours: [{ day: 'lunes', hours: '9 a.m.–7 p.m.' }], claimThisBusiness: false,
      reviews: [{ name: 'Mariana', stars: 5, text: 'Precioso', publishedAtDate: '2026-11-20T00:00:00Z', responseFromOwnerText: null }, { name: 'Paty', stars: 5, text: null, responseFromOwnerText: '¡Gracias!' }],
    }, null);
    expect(f).toMatchObject({ nombre: 'Dulce Lupita Pastelería', placeId: 'ChIJ123', calificacion: 4.6, totalResenas: 23, horario: ['lunes: 9 a.m.–7 p.m.'], sinReclamar: false });
    expect(f?.resenas).toEqual([
      { autor: 'Mariana', estrellas: 5, texto: 'Precioso', fecha: '2026-11-20T00:00:00.000Z', respondida: false, respuesta: null },
      { autor: 'Paty', estrellas: 5, texto: '', fecha: null, respondida: true, respuesta: '¡Gracias!' },
    ]);
    expect(fichaCoincide({ nombre: 'Panadería Otra', telefono: '+52 222 765 4321', sitioWeb: null }, { telefonos: ['2227654321'] }).coincide).toBe(true);
    expect(fichaCoincide({ nombre: 'Panadería Otra', telefono: null, sitioWeb: null }, { nombre: 'Dulce Lupita' }).coincide).toBe(false);
  });
});
