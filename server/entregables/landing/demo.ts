/**
 * Arnés de pruebas y servidor local del Carril D (puerto 8785).
 *
 * Uso:
 *   npx tsx server/entregables/landing/demo.ts                # genera tmp/D/landing.html y variantes por giro
 *   npx tsx server/entregables/landing/demo.ts --servir       # además levanta http://127.0.0.1:8785 para verlo en navegador
 *   npx tsx --env-file=.env.local server/entregables/landing/demo.ts   # con IA real si hay llave
 */
import { serve } from '@hono/node-server';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { Hono } from 'hono';
import { crearArnes } from '../../arnes';
import { crearRutasPublicas, type NucleoPublico } from '../../rutas/publico';
import type { FilaNegocio, KitMarca, SitioGuardado } from '../../tipos';
import { CONSTRUCTORAS_LANDING, dibujarLanding, dibujarLigaUnica, type ContenidoLanding, type ContenidoLigaUnica } from '.';

interface CasoDemo {
  clave: string;
  negocio: Partial<FilaNegocio>;
  kit?: KitMarca;
  sinLecturas?: boolean;
  instruccion?: string;
}

const CASOS_EXTRA: CasoDemo[] = [
  {
    clave: 'guitarras',
    negocio: {
      slug: 'cuerdas-del-sur',
      nombre: 'Cuerdas del Sur',
      frase: 'Vendo guitarras acústicas y accesorios en línea para todo México',
      giro: 'Tienda de guitarras en línea',
      tipo: 'en_linea',
      cliente: 'personas',
      ciudad: 'Guadalajara',
      whatsapp: '33 1234 5678',
      perfil: {
        atiendeEnZona: false,
        queVende: 'Guitarras acústicas, cuerdas y fundas con envío a todo México',
        publico: 'Músicos y principiantes en todo México',
        productos: [
          { nombre: 'Guitarra Acústica Clásica Cedro', descripcion: 'Tapa de cedro, ideal para iniciar o tocar en vivo.', precio: '$2,450 MXN', fuente: 'Catálogo del dueño' },
          { nombre: 'Guitarra Electroacústica Concierto', descripcion: 'Con afinador integrado y funda acolchada.', precio: '$4,200 MXN', fuente: 'Catálogo del dueño' },
          { nombre: 'Juego de cuerdas fósforo bronce', descripcion: 'Calibre ligero para sonido brillante.', precio: '$220 MXN', fuente: 'Catálogo del dueño' },
        ],
      },
    },
    kit: {
      nombre: 'Cuerdas del Sur',
      eslogan: 'El sonido que te acompaña en cada canción',
      colores: { primario: '#9A3412', secundario: '#431407', acento: '#D97706', fondo: '#FFFBF5', texto: '#292524' },
      tipografias: { titulos: 'Fraunces', cuerpo: 'Plus Jakarta Sans' },
      logo: { colorId: null, blancoId: null, iconoId: null, svg: null },
      voz: { tono: 'Apasionada, clara y práctica', palabrasSi: ['sonido', 'envío seguro'], palabrasNo: ['barato'] },
      estiloVisual: 'madera cálida',
      origen: 'propuesta',
    },
    sinLecturas: true,
  },
  {
    clave: 'consultoria',
    negocio: {
      slug: 'norte-consultores',
      nombre: 'Norte Consultores',
      frase: 'Consultoría de procesos y operación para empresas familiares en Monterrey',
      giro: 'Consultoría a empresas',
      tipo: 'mixto',
      cliente: 'empresas',
      ciudad: 'Monterrey',
      whatsapp: '81 8765 4321',
      perfil: {
        atiendeEnZona: true,
        queVende: 'Orden operativo, procesos claros y acompañamiento para pymes y empresas familiares',
        publico: 'Directores y dueños de empresas medianas en Nuevo León',
        direccion: 'Calzada del Valle 400, San Pedro Garza García, N.L.',
        horario: 'Lunes a viernes de 9:00 am a 6:00 pm',
        correo: 'hola@norteconsultores.ejemplo',
        productos: [
          { nombre: 'Diagnóstico operativo', descripcion: 'Mapeo de procesos clave y plan de orden en 4 semanas.', fuente: 'Dueño' },
          { nombre: 'Acompañamiento mensual', descripcion: 'Sesiones semanales con dirección y seguimiento de indicadores.', fuente: 'Dueño' },
        ],
      },
    },
    kit: {
      nombre: 'Norte Consultores',
      eslogan: 'Orden real para empresas que quieren crecer',
      colores: { primario: '#1E3A5F', secundario: '#0F172A', acento: '#0D9488', fondo: '#F8FAFC', texto: '#0F172A' },
      tipografias: { titulos: 'Montserrat', cuerpo: 'Inter' },
      logo: { colorId: null, blancoId: null, iconoId: null, svg: null },
      voz: { tono: 'Directa, profesional y sin rodeos', palabrasSi: ['claridad', 'resultados'], palabrasNo: ['magia'] },
      estiloVisual: 'corporativo limpio',
      origen: 'propuesta',
    },
    sinLecturas: true,
  },
  {
    clave: 'impresion3d',
    negocio: {
      slug: 'taller-capa3d',
      nombre: 'Taller Capa3D',
      frase: 'Hacemos piezas, prototipos y refacciones en impresión 3D a pedido',
      giro: 'Impresión 3D a pedido',
      tipo: 'mixto',
      cliente: 'ambos',
      ciudad: 'Querétaro',
      whatsapp: '442 555 0199',
      perfil: {
        atiendeEnZona: true,
        queVende: 'Prototipos, refacciones plásticas y regalos personalizados en impresión 3D',
        productos: [
          { nombre: 'Prototipo funcional en PLA / PETG', descripcion: 'Desde tu archivo o boceto con medidas.', fuente: 'Dueño' },
          { nombre: 'Piezas de alta precisión en resina', descripcion: 'Acabado liso para modelos detallados.', fuente: 'Dueño' },
        ],
      },
    },
    kit: {
      nombre: 'Taller Capa3D',
      eslogan: 'De tu idea a una pieza real en tus manos',
      colores: { primario: '#4F46E5', secundario: '#1E1B4B', acento: '#06B6D4', fondo: '#F8FAFF', texto: '#1E1B4B' },
      tipografias: { titulos: 'Poppins', cuerpo: 'Plus Jakarta Sans' },
      logo: { colorId: null, blancoId: null, iconoId: null, svg: null },
      voz: { tono: 'Creativa y resolutiva', palabrasSi: ['a tu medida', 'precisión'], palabrasNo: [] },
      estiloVisual: 'técnico moderno',
      origen: 'propuesta',
    },
    sinLecturas: true,
  },
  {
    clave: 'caso-pobre',
    negocio: {
      slug: 'servicios-el-roble',
      nombre: 'Servicios El Roble',
      frase: 'Hago mantenimiento y reparaciones para casas',
      giro: 'Mantenimiento para el hogar',
      tipo: 'fisico',
      cliente: 'personas',
      ciudad: null,
      whatsapp: null,
      perfil: {
        atiendeEnZona: true,
        queVende: 'Reparaciones generales para el hogar',
      },
    },
    kit: {
      nombre: 'Servicios El Roble',
      eslogan: null,
      colores: { primario: '#15803D', secundario: '#14532D', acento: '#CA8A04', fondo: '#FAF9F6', texto: '#1C1917' },
      tipografias: { titulos: 'Plus Jakarta Sans', cuerpo: 'Plus Jakarta Sans' },
      logo: { colorId: null, blancoId: null, iconoId: null, svg: null },
      voz: null,
      estiloVisual: null,
      origen: 'neutra',
    },
    sinLecturas: true,
  },
];

async function correrDemo() {
  console.log('\n🐜 Carril D · Probando constructoras de landing, liga única y dominios\n');

  const borradores = new Map<string, SitioGuardado>();
  const publicados = new Map<string, SitioGuardado>();

  // 1. Caso principal: Dulce Lupita (pastelería con local, reseñas y redes del ejemplo)
  const arnes = crearArnes({ carpeta: 'D' });
  const ctxLanding = arnes.contextoConstruccion('landing');
  const resLanding = await CONSTRUCTORAS_LANDING.landing!(ctxLanding);
  const contenidoPrincipal = resLanding.contenido as ContenidoLanding;

  const htmlBorrador = dibujarLanding(contenidoPrincipal, ctxLanding.kit, ctxLanding.negocio, { borrador: true });
  const htmlPublicada = dibujarLanding(contenidoPrincipal, ctxLanding.kit, ctxLanding.negocio, { borrador: false });
  writeFileSync(path.join(arnes.carpeta, 'landing.html'), htmlPublicada, 'utf8');
  writeFileSync(path.join(arnes.carpeta, 'landing-borrador.html'), htmlBorrador, 'utf8');
  await arnes.guardarVista('landing-ficha', resLanding);

  const pesoKb = (Buffer.byteLength(htmlPublicada, 'utf8') / 1024).toFixed(1);
  console.log(`✔ Dulce Lupita landing lista (${pesoKb} KB, ${resLanding.archivos.length} archivos, ${resLanding.preguntas?.length ?? 0} preguntas)`);

  borradores.set('ent-landing', {
    negocio: ctxLanding.negocio,
    tipo: 'landing',
    version: 1,
    contenido: contenidoPrincipal,
    kit: ctxLanding.kit,
    publicado: false,
  });
  publicados.set('landing:dulce-lupita', {
    negocio: ctxLanding.negocio,
    tipo: 'landing',
    version: 1,
    contenido: contenidoPrincipal,
    kit: ctxLanding.kit,
    publicado: true,
  });

  // 1b. "Hazlo de nuevo" con instrucción del dueño
  const ctxRehacer = arnes.contextoConstruccion('landing', {
    version: 2,
    anterior: { numero: 1, contenido: contenidoPrincipal, comentarioDueno: 'Hazlo más formal y quita la sección de preguntas' },
    instruccion: 'Hazlo más formal y quita la sección de preguntas',
  });
  const resRehacer = await CONSTRUCTORAS_LANDING.landing!(ctxRehacer);
  const htmlRehacer = dibujarLanding(resRehacer.contenido as ContenidoLanding, ctxRehacer.kit, ctxRehacer.negocio, { borrador: true });
  writeFileSync(path.join(arnes.carpeta, 'landing-rehecha.html'), htmlRehacer, 'utf8');
  borradores.set('ent-landing-v2', {
    negocio: ctxRehacer.negocio,
    tipo: 'landing',
    version: 2,
    contenido: resRehacer.contenido,
    kit: ctxRehacer.kit,
    publicado: false,
  });
  console.log(`✔ Dulce Lupita v2 ("Hazlo de nuevo") lista (mostrar FAQ = ${(resRehacer.contenido as ContenidoLanding).preguntasFrecuentes.mostrar})`);

  // 2. P1: Liga única de Dulce Lupita
  const ctxLiga = arnes.contextoConstruccion('liga_unica', {
    otros: [
      {
        tipo: 'landing',
        estado: 'publicado',
        contenido: contenidoPrincipal,
        publicadoUrl: '/s/dulce-lupita',
        archivos: resLanding.archivos,
      },
    ],
  });
  const resLiga = await CONSTRUCTORAS_LANDING.liga_unica!(ctxLiga);
  const htmlLiga = dibujarLigaUnica(resLiga.contenido as ContenidoLigaUnica, ctxLiga.kit, ctxLiga.negocio, { borrador: false });
  writeFileSync(path.join(arnes.carpeta, 'liga-unica.html'), htmlLiga, 'utf8');
  await arnes.guardarVista('liga-unica-ficha', resLiga);
  borradores.set('ent-liga_unica', {
    negocio: ctxLiga.negocio,
    tipo: 'liga_unica',
    version: 1,
    contenido: resLiga.contenido,
    kit: ctxLiga.kit,
    publicado: false,
  });
  publicados.set('liga_unica:dulce-lupita', {
    negocio: ctxLiga.negocio,
    tipo: 'liga_unica',
    version: 1,
    contenido: resLiga.contenido,
    kit: ctxLiga.kit,
    publicado: true,
  });
  console.log(`✔ Liga única lista (${(Buffer.byteLength(htmlLiga, 'utf8') / 1024).toFixed(1)} KB)`);

  // 3. P1: Dominios (consulta real si hay red con revisarDominio del carril C)
  const ctxDominios = arnes.contextoConstruccion('dominios');
  const resDominios = await CONSTRUCTORAS_LANDING.dominios!(ctxDominios);
  await arnes.guardarVista('dominios-ficha', resDominios);
  console.log(`✔ Dominios listo (${resDominios.archivos.length} archivo)`);

  // 4. Otros giros y caso pobre
  for (const caso of CASOS_EXTRA) {
    const arnesCaso = crearArnes({
      carpeta: 'D',
      negocio: caso.negocio,
      kit: caso.kit,
      lecturas: caso.sinLecturas ? {} : undefined,
    });
    const ctxCaso = arnesCaso.contextoConstruccion('landing', {
      activos: caso.sinLecturas ? [] : arnesCaso.activos,
      instruccion: caso.instruccion ?? null,
    });
    const resCaso = await CONSTRUCTORAS_LANDING.landing!(ctxCaso);
    const contenidoCaso = resCaso.contenido as ContenidoLanding;
    const htmlCaso = dibujarLanding(contenidoCaso, ctxCaso.kit, ctxCaso.negocio, { borrador: false });
    writeFileSync(path.join(arnes.carpeta, `landing-${caso.clave}.html`), htmlCaso, 'utf8');

    const slug = ctxCaso.negocio.slug ?? caso.clave;
    borradores.set(`ent-${caso.clave}`, {
      negocio: ctxCaso.negocio,
      tipo: 'landing',
      version: 1,
      contenido: contenidoCaso,
      kit: ctxCaso.kit,
      publicado: false,
    });
    publicados.set(`landing:${slug}`, {
      negocio: ctxCaso.negocio,
      tipo: 'landing',
      version: 1,
      contenido: contenidoCaso,
      kit: ctxCaso.kit,
      publicado: true,
    });
    console.log(
      `✔ ${caso.clave} (${contenidoCaso.variante} / ${contenidoCaso.cotizador.tipo}): ${(Buffer.byteLength(htmlCaso, 'utf8') / 1024).toFixed(1)} KB · WA=${Boolean(contenidoCaso.contacto.whatsapp)} · estimado=${contenidoCaso.cotizador.mostrarEstimado}`,
    );
  }

  console.log(`\nArchivos generados en: ${arnes.carpeta}`);

  // 5. Servidor local en puerto 8785 si se pide `--servir`
  if (process.argv.includes('--servir') || process.env.SERVIR === '1') {
    const puerto = Number(process.env.PUERTO_API ?? 8785);
    const nucleoDemo: NucleoPublico = {
      async leerBorrador(id) {
        return borradores.get(id) ?? null;
      },
      async leerPublicado(slug, tipo) {
        return publicados.get(`${tipo}:${slug}`) ?? null;
      },
    };

    const app = new Hono();
    app.get('/', (c) =>
      c.html(`<!doctype html><html lang="es-MX"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Demo Carril D</title>
<body style="font-family:system-ui;max-width:680px;margin:32px auto;padding:0 18px;line-height:1.7;background:#FAF6F0;color:#231F20">
<h1>Carril D · Vistas en vivo (puerto ${puerto})</h1>
<ul>
  <li><a href="/s/borrador/ent-landing">Borrador: Dulce Lupita (pastelería con cinta de vista previa)</a></li>
  <li><a href="/s/dulce-lupita">Publicada: Dulce Lupita</a></li>
  <li><a href="/s/borrador/ent-landing-v2">Borrador v2: Dulce Lupita (formal, sin preguntas)</a></li>
  <li><a href="/s/cuerdas-del-sur">Publicada: Cuerdas del Sur (guitarras en línea con precios confirmados)</a></li>
  <li><a href="/s/norte-consultores">Publicada: Norte Consultores (servicios B2B)</a></li>
  <li><a href="/s/taller-capa3d">Publicada: Taller Capa3D (impresión 3D a pedido)</a></li>
  <li><a href="/s/servicios-el-roble">Publicada: Servicios El Roble (caso pobre: sin WA, sin mapa, sin fotos)</a></li>
  <li><a href="/l/borrador/ent-liga_unica">Borrador: Liga única Dulce Lupita</a></li>
  <li><a href="/l/dulce-lupita">Publicada: Liga única Dulce Lupita</a></li>
  <li><a href="/s/no-existe">Página 404 amable</a></li>
</ul></body></html>`),
    );
    app.route('/', crearRutasPublicas(() => nucleoDemo));

    serve({ fetch: app.fetch, port: puerto, hostname: '127.0.0.1' }, () => {
      console.log(`\n🌐 Servidor demo Carril D escuchando en http://127.0.0.1:${puerto}`);
    });
  }
}

correrDemo().catch((err) => {
  console.error(err);
  process.exit(1);
});
